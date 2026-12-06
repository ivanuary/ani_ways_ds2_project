# Ani-Ways: Zero-Waste Cold-Chain Routing

**User Manual**

Created by **Group 7 | BSCS 2-4**, December 2026

- Wiljean Mae G. Ariola
- Melfred U. Bernabe
- Leon Angelo Kharl A. Cañelas
- Catherine Joyce V. Manuel
- Gabriel Ivan T. Morauda

---

## Table of Contents

1. [Introduction](#introduction)
2. [Getting Started](#getting-started)
3. [Key Terms to Know](#key-terms-to-know)
4. [Step-by-Step Instructions](#step-by-step-instructions)
5. [Troubleshooting / FAQ](#troubleshooting--faq)
6. [Contact / Support](#contact--support)

---

## Introduction

Ani-Ways is a website that helps transport operators, dispatchers, and cooperative logistics coordinators who plan deliveries of fruits and vegetables choose the order of market stops that will keep their harvest freshest. It is simple and easy to use: pick a farm and the markets you will deliver to, and Ani-Ways checks every possible stop order for you.

For each order, the system estimates how fresh the produce will be at every market, based on travel time and temperature. It then rejects routes that drop below the minimum freshness and recommends the best one.

**What you can do with Ani-Ways:**

- Compare every possible stop order for 2 to 6 markets
- See the estimated freshness at each market
- See the delivery route drawn on a real road map
- Find out which routes pass or fail your freshness standard
- See the full calculation behind the recommended route
- Print your results

---

## Getting Started

**What you need:**

- A device with an up-to-date web browser such as Google Chrome, Microsoft Edge, Mozilla Firefox, or Safari
- An internet connection

**How to open Ani-Ways:**

1. Open your web browser.
2. Go to the Ani-Ways website address: <https://ani-ways-ds2-project.onrender.com>
3. Wait for the home page to load.

**Finding your way around:**

The navigation bar at the top of every page has three links:

| Link | What it does |
| --- | --- |
| Home | Returns to the main page |
| Plan Delivery | Starts a new delivery plan |
| How it Works | Explains how AgriFresh compares routes and estimates freshness |

> **Note:** You can click these links at any time to move between pages.

---

## Key Terms to Know

| Term | Meaning |
| --- | --- |
| Starting farm | The farm where the delivery begins, shown with its ID (for example, F0 — Cosmic Farm). Every route starts here. |
| Market destination | A market where produce will be dropped off, shown with its ID (M0 to M5). You can choose 2 to 6. |
| Stop order / Route | The order in which the truck visits the markets. |
| AgriFresh dataset | The built-in list of farms, markets, and market temperatures that AgriFresh uses. The *Dataset ready* badge means it has loaded. |
| OSRM | Open Source Routing Machine, a free service that gives AgriFresh the road distance and travel time for each leg. Its times are estimates, not live traffic. |
| Leg | One trip between two points, such as a farm to the first market, or one market to the next. |
| Freshness (Q) | An estimate of produce quality. It starts at 100% at the farm and goes down after each leg. |
| Q(k) | The freshness when the truck arrives at stop number k. Q(0) is the farm, always 100%. |
| Minimum acceptable freshness (threshold) | The lowest freshness allowed at any market. The default is 75%. |
| Time loss | Freshness lost because of travel time: 1.5 points per hour on the road (α = 1.5). |
| Temperature loss | Freshness lost because of heat: 0.1 points per °C at the market (β = 0.1). |
| Quality loss | Time loss plus temperature loss for one leg. |
| Permutation count (n!) | The number of possible stop orders. For example, 3 markets give 3! = 3 × 2 × 1 = 6 orders. |
| Passing route | A route where freshness stays at or above the threshold at every market. |
| Rejected route | A route where freshness falls below the threshold at one or more markets. |
| Unavailable route | A route that cannot be scored because some data for one of its legs is missing. |
| Recommended route | The passing route with the highest final freshness. Ties go to shorter travel time. |
| Feasibility status | Shows whether the recommended route is a Passing route or not. |

---

## Step-by-Step Instructions

Planning a delivery takes four screens: the Home page, then three planning steps. A progress bar at the top of each step shows where you are: **Locations**, **Settings**, and **Review**. A finished step gets a check mark.

The example in this manual uses **Cosmic Farm** delivering to **Balintawak Market (Quezon City)** and **Divisoria/Padre Rada Market (Manila)**.

### 1. Home Page

The Home page introduces AgriFresh and is where every new plan begins.

1. Look at the top of the page for the AgriFresh title and the line *Compare routes and estimate freshness at every stop*.
2. Scroll down to read **Plan in three steps**, **The Problem**, and **How routes are compared** for a quick overview.
3. Click **See the model** under *The Problem* if you want to read how AgriFresh works first.
4. Click **Plan Delivery** to start a new plan.

### Step 1: Select Delivery Locations

In this step, you choose where the delivery starts and where it goes.

1. Check that the **Dataset ready** badge appears at the top right of the *Delivery locations* box. This means the farms and markets have loaded.
2. Under **Select Starting Farm**, click the *Choose a farm* dropdown and pick one farm, for example **F0 — Cosmic Farm**.
3. Under **Select Market Destinations**, tick the box beside each market you will deliver to. Choose 2 to 6 markets. The badge at the right shows how many you have selected.
4. Read the green box below the list. It shows how many stop orders will be checked, for example *2 markets = 2! = 2 possible stop orders*.
5. Click **Continue**.

> **Note:** The Continue button stays light gray until you pick a farm and at least 2 markets. Click **Back to Home** if you want to leave.

### Step 2: Freshness Settings

In this step, you set the lowest freshness you will accept at any market.

1. Note that **Starting freshness** is fixed at 100%. You cannot change it.
2. In **Minimum acceptable freshness**, type a value from 0 to 100. Leave it at 75 to use the standard setting.
3. Click **Continue**, or click **Back** to change your locations.

> **Note:** A higher threshold is stricter, so fewer routes will pass.

### Step 3: Review and Optimize

In this step, you check your plan before running it.

1. Read the **Delivery plan summary**: starting farm, number of selected markets, destinations, and minimum freshness.
2. Check the badge at the top right of the summary. It shows how many routes will be checked, for example *2 routes*.
3. Note the reminder at the bottom: one truck, each market visited once, and no return trip.
4. If something is wrong, click **Back** to fix it.
5. When everything is correct, click **Find Best Route**.

> **Note:** AgriFresh gets the road distance and travel time for every leg from OSRM, checks every stop order, and opens the Delivery Results page.

### Step 4: Understanding Your Results

After you click **Find Best Route**, the Delivery Results page shows the best stop order and how fresh the produce will be at each market.

#### 5.1 Delivery Results Page

The top of the page shows the recommended route. A green **Passing** badge and the words *Meets selected requirement* mean the route keeps freshness at or above your threshold at every market. The route itself appears as a row of boxes, from the farm to the last market.

| Card | What it tells you |
| --- | --- |
| Total road distance | Total kilometers on the road, from OSRM |
| Estimated road time | Total hours on the road, from OSRM |
| Estimated final freshness | Freshness at the last market |
| Routes evaluated | How many stop orders were checked (n!) |
| Feasibility status | Whether the recommended route is a Passing route |

Scroll down to see the rest of the page:

- **Recommended route map** draws the road route from OSRM. The farm is marked **F** and the markets are numbered in stop order. Use **+** and **−** to zoom. Travel times are estimates, not live traffic.
- **Quality by stop** shows a bar for the departure (100%) and for each market. The thin red line marks your threshold. A bar that ends left of the line is below the threshold.
- **Stop details** is a table with one row per market.

| Column | Meaning | Example (Balintawak Market) |
| --- | --- | --- |
| Stop | The market name | Balintawak Market, Quezon City |
| Road distance | Kilometers driven on this leg | 258.93 km |
| Road time | Hours on the road for this leg | 4.09 h |
| Temperature | Temperature at the market, from the dataset | 23.5°C |
| Quality loss | Freshness lost on this leg | −8.48 points |
| Remaining | Freshness on arrival | 91.52% |
| Status | Pass or Fail against your threshold | Pass |

#### 5.2 View Calculations

Click **View Calculations** near the bottom of the Results page to see the math behind the result. It opens the number of stop orders checked and the freshness formula for each stop:

```
Q(k) = Q(k − 1) − [ α × hours(k) + β × temperature(k) ]
```

Here **α = 1.5** points per hour and **β = 0.1** points per °C. For the example route:

| Stop | Previous | Time loss (1.5 × hours) | Temp. loss (0.1 × °C) | New score |
| --- | --- | --- | --- | --- |
| Balintawak Market | 100% | −6.13 | −2.35 | 91.52% |
| Divisoria/Padre Rada Market | 91.52% | −0.43 | −2.74 | 88.36% |

So:

- Q(1) = 100 − (6.13 + 2.35) = **91.52%**
- Q(2) = 91.52 − (0.43 + 2.74) = **88.36%**

#### 5.3 Route Comparison Page

Click **Compare All Routes** (the button shows the number, for example *Compare All 2 Routes*) at the bottom of the Results page to see every stop order.

1. Check the counters at the top: **Routes evaluated**, **Passing routes**, **Rejected routes**, and **Unavailable routes**.
2. Use the tabs **All**, **Passing**, **Rejected**, or **Unavailable** to filter the list.
3. Use the **Sort by** dropdown to change the order, for example by *Final Freshness*.
4. Click **View Details** on any route to open its *Calculation details* table: distance, travel time, temperature, previous score, time loss, temperature loss, and new score for each stop. Click **Hide Details** to close it.
5. Click **← Back to Results** to return.

AgriFresh ranks routes in four steps:

1. Reject any route that falls below the threshold at any stop.
2. Rank passing routes by highest final freshness.
3. Use the shorter travel time to break a tie.
4. If routes are still tied, show all of them as equally recommended.

#### 5.4 Other Options on the Results Page

- Click **Edit Inputs** (top right) to change your farm, markets, or threshold and run again.
- Click **Print Results** (top right) to print the page or save it as a PDF.
- Click **Start New Plan** (bottom) to begin again from the start.

### 6. How It Works Page

Click **How It Works** in the navigation bar, or **See the model** on the Home page, for a simple explanation of AgriFresh. Use the **On this page** list on the left to jump to a section:

1. The delivery problem
2. Permutations
3. Recursive quality calculations, with a worked example
4. Filtering and ranking. Click **View pseudocode** to see the algorithm.
5. Assumptions and limitations

Click **Try Sample Data** at the top to start a plan with sample inputs.

---

## Troubleshooting / FAQ

**Why can't I click Continue on Step 1?**
You need one starting farm and at least 2 markets selected. You can select up to 6 markets.

**The farm list is empty. What should I do?**
Wait for the *Dataset ready* badge to appear, then try again. If it does not appear, refresh the page.

**Why can't I click Continue on Step 2?**
The minimum freshness must be a number from 0 to 100. Fix the value and the button will turn dark green again.

**Why were all my routes rejected?**
Your threshold may be too high for the distance traveled. Lower the threshold, choose fewer markets, or split the delivery into two trips.

**Why does it take longer when I choose 6 markets?**
AgriFresh checks every stop order. 6 markets have 720 possible orders, while 3 markets have only 6.

**Two routes have the same final freshness. Which one is recommended?**
The route with the shorter total travel time. If they are still tied, AgriFresh shows all of them as equally recommended.

**Is the travel time based on live traffic?**
No. Road distance and travel time are estimates from OSRM. They do not include live traffic, loading time, or delivery windows.

**Where do the temperatures come from?**
From the AgriFresh dataset, which stores a temperature for each market.

**Does the truck return to the farm?**
No. Each route ends at the last market.

**Does a passing route guarantee the produce will not spoil?**
No. The freshness score is a simplified planning estimate, not a food-safety assessment.

**How do I save or share my results?**
Click **Print Results** on the Results page. You can print it or choose *Save as PDF* in the print window.

**How do I change my plan after seeing results?**
Click **Edit Inputs** on the Results page, or **Start New Plan** to begin again.

---

## Contact / Support

| Name | Email |
| --- | --- |
| Wiljean Mae G. Ariola | ariolawiljeanmaegonzales@gmail.com |
| Melfred U. Bernabe | melfredbernabe7@gmail.com |
| Leon Angelo Kharl A. Cañelas | leoncanelas7@gmail.com |
| Catherine Joyce V. Manuel | cinaxinn@gmail.com |
| Gabriel Ivan T. Morauda | pupgabrielmorauda@gmail.com |