# Ani-Ways System Flow: Report Script

*How to use this script: read the plain paragraphs out loud, and show or point to the tables. The small "If asked" notes are for answering questions, so you don't need to read them.*

---

## Introduction

Our system has two parts that work together.

The first part is the **website**, the screen the user sees. It runs on **port 8443**.

The second part is the **backend server**, which works behind the scenes. It runs on **port 8080**. It holds our data and does all the calculations.

Our data does not come from a database. It comes from **two CSV files**, which are simple spreadsheet files.

### The parts of our system

| Part | What it is | Port | What it does |
|---|---|---|---|
| **Website** (frontend) | The screen the user sees | **8443** | Shows the pages, collects the user's choices, and displays the results |
| **Server** (backend) | Works behind the scenes | **8080** | Loads the data and calculates the routes |
| **CSV files** | Our data source | None (just files) | Store the farms, the markets, and the paths between them |
| **OpenStreetMap** | Outside service | Internet (HTTPS) | Gives us the map background |
| **OSRM** | Outside service | Internet (HTTPS) | Gives us the road line drawn on the map |

### Our data files

| File | What's inside | How many |
|---|---|---|
| `locations.csv` | Each farm and market's ID, name, type, and map location (latitude and longitude) | 4 farms (F0–F3) and 6 markets (M0–M5) |
| `paths.csv` | The distance (km) and temperature (°C) between two places | 39 connections |

The diagram shows the whole journey in seven stages, from starting the server to showing the results.

---

## Stage 1. Starting the server

Everything begins when we start the backend server.

As it starts up, the server opens our two CSV files **one time only** and copies everything into its memory. This includes every farm, every market, and the distance and temperature between them.

We do it this way because reading from memory is much faster than opening the files again every time a user asks for something.

| Data comes from | Data goes to | Port | What it needs |
|---|---|---|---|
| `locations.csv` and `paths.csv` | The server's memory | 8080 (server starts here) | The file names of the two CSVs |

**Who does it:**

| Side | Function | File | What it does |
|---|---|---|---|
| Server | `main()` | `Ds2ProjectApplication.java` | Starts the Spring Boot server on port 8080 |
| Server | `DataLoader()` (runs once at startup) | `DataLoader.java` | Loads both CSV files into memory |
| Server | `readCsv()` | `DataLoader.java` | Reads one CSV file line by line |

> **If asked:**
> - The server is started with `./mvnw spring-boot:run`.
> - The CSV files are in `src/main/resources/data/`.

---

## Stage 2. Opening the website

Next, the user opens the website in the browser.

Right away, the website asks the backend server for the list of farms and markets. We call this request **"get dataset"**.

Here's a key point: the website **cannot open the CSV files by itself**. Browsers are not allowed to read files on a computer, for security reasons. So the website has to **ask the server**, and the server sends the data back.

**Website (port 8443) → forwarded to → Server (port 8080) → server replies with the farms and markets → back to the website**

The website keeps this list so it can show the farms and markets as choices later.

| Data comes from | Data goes to | Port | What it needs |
|---|---|---|---|
| The server's memory (from the CSV files) | The website, to be shown as choices | Website 8443 → server 8080 | Nothing. It simply asks for all the data |

**Who does it:**

| Side | Function | File | What it does |
|---|---|---|---|
| Website | `useEffect` (runs when the app opens) | `App.tsx` | Starts loading the data |
| Website | `loadAgriFreshDataset()` | `dataset.ts` | Sends the request `GET /api/dataset` |
| Website | Proxy setting | `vite.config.ts` | Forwards the request from port 8443 to 8080 |
| Server | `dataset()` | `RouteController.java` | Sends back every farm, market and path |
| Website | `setDataset()` | `App.tsx` | Saves the data so the planner can show it |

**What the server sends back:**

| Item | Example |
|---|---|
| Locations | F0 – Cosmic Farm, M0 – Balintawak Market, … with latitude and longitude |
| Paths | F0 → M0: 235.2 km, 23.5 °C |

**Decision: Was the data loaded?**

| Answer | What happens |
|---|---|
| **Yes** | The farms and markets are saved and ready to show in the planner |
| **No** (server not running) | The website shows *"The backend could not be reached."* |

> **If asked:**
> - The request is `GET /api/dataset`.
> - The forwarding from 8443 to 8080 is set up in `vite.config.ts`.

---

## Stage 3. Home page

The user lands on the Home page. From here, they can either read **How It Works**, which explains our method, or click **Plan Delivery** to start.

If they already filled in a plan before, the website first asks if they want to clear it.

Nothing is sent to the server at this stage. Everything happens on the user's screen.

| User clicks | What happens | Function | File |
|---|---|---|---|
| **Plan Delivery** | Opens a blank planner. It asks first if there are old inputs | `startPlan()` | `App.tsx` |
| **How It Works** | Opens the page that explains our method | `goTo("how")` shows the `HowItWorks` page | `App.tsx` → `HowItWorks.tsx` |

---

## Stage 4. Planning the delivery (3 steps)

The planner has three simple steps.

**Step 1. Choose locations.** The user picks **one farm** and **two to six markets**. These choices come from the list we got from the server in Stage 2.

**Step 2. Set the freshness limit.** The user enters the **minimum freshness** they will accept. The default is 75%.

**Step 3. Review.** The user checks their choices and clicks **Find Best Route**.

| Step | User does | Rule to continue | If the rule isn't met |
|---|---|---|---|
| 1. Locations | Picks 1 farm and 2–6 markets | A farm and at least 2 markets are selected | **Continue** stays locked |
| 2. Settings | Enters the minimum freshness (default 75%) | The number is between 0 and 100 | Shows *"Use a minimum freshness from 0–100."* |
| 3. Review | Checks the choices and clicks **Find Best Route** | — | — |

At this point, the user's choices are saved together as one **plan**:

| Part of the plan | Example | Where it comes from |
|---|---|---|
| Farm | **F0** (Cosmic Farm) | Step 1 |
| Markets | **M0, M1, M2** (Balintawak, Nepa Q-Mart, Divisoria) | Step 1 |
| Minimum freshness | **75%** | Step 2 |

Up to here, still nothing has been sent to the server. It all happens in the browser.

**Who does it:**

| Function | File | What it does |
|---|---|---|
| `toggleMarket()` | `Planner.tsx` | Adds or removes a market when the user ticks it (max 6) |
| `locationsValid` check | `Planner.tsx` | Unlocks **Continue** in Step 1 when a farm and 2+ markets are chosen |
| `thresholdValid` check | `Planner.tsx` | Unlocks **Continue** in Step 2 when the number is 0–100 |
| `setPlan()` | `App.tsx` | Saves the user's choices as the plan |

---

## Stage 5. Calculating the routes

When the user clicks **Find Best Route**, the button changes to **"Calculating routes…"** and is locked, so it can't be clicked twice.

The website then sends the user's plan to the server. It sends only **three pieces of information**:

| What is sent | Meaning | Example |
|---|---|---|
| **start** | The farm where the truck starts | F0 |
| **stops** | The markets to visit | M0, M1, M2 |
| **threshold** | The minimum freshness allowed | 75 |

The server does **not** need distances or temperatures from the website, because it already has them in memory from the CSV files. The website only tells the server **which** farm and markets the user picked.

| Data comes from | Data goes to | Port | What it needs |
|---|---|---|---|
| The user's plan (website) | The server | Website 8443 → server 8080 | start, stops, threshold |

**Who does it:**

| Side | Function | File | What it does |
|---|---|---|---|
| Website | `runPlan()` | `App.tsx` | Locks the button and starts the calculation |
| Website | `fetchRoutes(plan, dataset)` | `api.ts` | Sends the plan to the server and waits for the answer |
| Server | `routes()` | `RouteController.java` | Receives the request and checks the input |
| Server | `evaluate()` | `RouteEvaluator.java` | Runs the whole calculation |
| Server | `permute()` | `RouteEvaluator.java` | Lists every possible order of the markets |
| Server | `score()` | `RouteEvaluator.java` | Calculates the freshness at each stop |
| Server | `hours()` | `DataLoader.java` | Turns distance into travel time (km ÷ 50) |
| Server | `ALPHA` (1.5) and `BETA` (0.1) | `FreshnessCalculator.java` | The freshness-loss numbers used in the formula |

**First, the server checks the request.**

| Check | Error message if it fails |
|---|---|
| Is the start a farm? | "Start must be a farm (F0 to F3)" |
| Are the stops markets? | "Stops must be markets (M0 to M5)" |
| Are there 2 to 6 markets? | "Choose 2 to 6 markets" |
| Are there any repeated markets? | "Duplicate stops" |
| Is the freshness between 0 and 100? | "Threshold must be 0 to 100" |

If a check fails, the website shows the message, and the user can fix it and try again.

**If everything is correct, the server does two things.**

**1. It lists every possible order of visiting the markets.** We test **all** of them, so we're sure to find the best one.

| Number of markets | Possible orders |
|---|---|
| 2 | 2 |
| 3 | 6 |
| 4 | 24 |
| 5 | 120 |
| 6 | 720 |

**2. It calculates the freshness at every stop, for every order.** The produce starts at **100% fresh**. On each trip between two places, it loses freshness because of travel time and temperature.

| Freshness rule | Value |
|---|---|
| Starting freshness | 100% |
| Lost per hour of travel | 1.5 points |
| Lost per degree Celsius | 0.1 points |
| Travel time | distance ÷ 50 km per hour |
| Freshness at each stop | previous freshness − (1.5 × hours) − (0.1 × temperature) |
| A stop passes if | its freshness is at or above the minimum |

**Example of one trip:** from F0 to M0 is 235.2 km at 23.5 °C.

| Calculation | Result |
|---|---|
| Travel time = 235.2 ÷ 50 | 4.70 hours |
| Time loss = 1.5 × 4.70 | 7.06 points |
| Temperature loss = 0.1 × 23.5 | 2.35 points |
| Freshness at M0 = 100 − 7.06 − 2.35 | **90.59%** ✅ passes (≥ 75) |

Finally, the server sends all the routes back to the website.

| What the server sends back (for each route) | Meaning |
|---|---|
| Order | The order the markets are visited |
| Stops | Freshness, distance and time at each stop |
| Total distance and total hours | For the whole trip |
| Final freshness | Freshness at the last stop |
| Passing | Yes if every stop meets the minimum |
| First failing stop | The first market that drops below the minimum, if any |

> **If asked:**
> - The full request is `GET /api/routes?start=F0&threshold=75&stops=M0&stops=M1&stops=M2`.
> - The calculations are done by `RouteEvaluator.java`.

---

## Stage 6. Showing the results

The website receives the routes and **ranks** them. The top route becomes the **recommended route**.

| Ranking order | Rule |
|---|---|
| 1st | Routes where every stop passes come first |
| 2nd | Higher final freshness |
| 3rd | Less travel time |

**Who does it:**

| Function | File | What it does |
|---|---|---|
| `setResults()` and `goTo("results")` | `App.tsx` | Saves the routes and opens the Results page |
| `Results` page | `Results.tsx` | Shows the recommended route, chart and details |
| `rankRoutes()` | `planner.ts` | Sorts the routes to find the best one |

**Decision: Does the best route pass?**

| Answer | What the user sees |
|---|---|
| **Yes** | The recommended route: stop order, total km, travel hours and final freshness |
| **No** | *"No route meets the selected requirement,"* plus the best-scoring route and the first stop that drops below the limit |

The results page also shows a **map**. This is the only part that uses outside services. They are used **only for drawing**. All the numbers come from **our own server and CSV data**.

| Map part | Comes from | Port | Function | File | What it needs |
|---|---|---|---|---|---|
| Map background | OpenStreetMap | Internet (HTTPS) | `L.tileLayer()` | `RouteMap.tsx` | The area to show |
| Farm and stop markers | Our CSV data (latitude and longitude) | — (already on the website) | `L.marker()` | `RouteMap.tsx` | The farm and the stops in order |
| Road line (request) | OSRM | Internet (HTTPS) | `getRouteLine()` | `osrm.ts` | The list of places in visiting order |
| Road line (drawing) | The path OSRM sent back | — | `L.polyline()` | `RouteMap.tsx` | The list of road points |

To avoid asking OSRM too often, the website remembers each road line for 24 hours.

**Decision: Was the road line received?**

| Answer | What happens |
|---|---|
| **Yes** | A green road line is drawn on the map |
| **No** | The markers still show, with a short message |

Below the map, the page shows a chart of freshness at each stop, a table of details, and the formula we used.

---

## Stage 7. After the results

| User clicks | What happens | Function | File |
|---|---|---|---|
| **Compare All Routes** | Shows every possible order side by side. It can be filtered by passing or rejected | `goTo("comparison")`, then `sortRoutes()` | `App.tsx`, then `Comparison.tsx` |
| **Edit Inputs** | Goes back to the planner with their choices still filled in | `setPlan(results.plan)` and `goTo("planner")` | `App.tsx` |
| **Start New Plan** | Starts again with a blank planner | `startPlan()` | `App.tsx` |
| **Done** | Reads or prints the result | — (the browser's print) | — |

---

## Closing summary

To sum it up:

| Step | Where the data is |
|---|---|
| 1 | Stored in the **CSV files** |
| 2 | Loaded once into the **server's memory** (port 8080) |
| 3 | Sent to the **website** as farm and market choices (port 8443) |
| 4 | The user's **plan** (farm, markets, minimum freshness) is sent back to the server |
| 5 | The server **calculates every route** and sends the results |
| 6 | The website **ranks and shows** them, with a map from OpenStreetMap and OSRM |

In one sentence: **the user picks the farm, the markets and the minimum freshness, our server tests every possible route order using the CSV data, and the website shows the freshest route that meets the requirement.**

---

## Quick reference (for questions only)

| Question | Answer |
|---|---|
| What port is the website on? | 8443 |
| What port is the server on? | 8080 |
| Do we use a database? | No. We use two CSV files that the server loads into memory |
| How does the website get the farm list? | It asks the server: `GET /api/dataset` |
| What does the website send to calculate routes? | start (farm), stops (markets), threshold (minimum freshness) |
| Where are distances and temperatures? | In `paths.csv`, loaded by the server, never sent by the website |
| How many routes are tested? | Every possible order: 3 markets = 6, 4 = 24, 5 = 120, 6 = 720 |
| Freshness formula? | Start at 100. Each trip: minus (1.5 × hours) minus (0.1 × °C). Hours = km ÷ 50 |
| What are OpenStreetMap and OSRM for? | Only the map picture and the road line, not the calculations |
