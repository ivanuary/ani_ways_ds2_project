package edu.wilgabmelleocath.ds2_project;

import java.util.ArrayList; // Collection class for dynamic arrays, used to store ordered lists of elements.
import java.util.HashSet; // Collection class for sets, used to ensure uniqueness of elements (e.g., to check for duplicate stops). 
import java.util.List; // Collection class for dynamic arrays, used to store ordered lists of elements.

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController // Marks this class as a REST controller, allowing it to handle HTTP requests and return JSON responses.
public class RouteController {

    private final DataLoader data; // Loads the CSV data and provides access to distances, temperatures, and other information about locations (farms and markets).
    private final RouteSolver solver; // Solves the route optimization problem by finding the best order of stops that maximizes freshness while minimizing distance and time.
    private final RouteEvaluator evaluator; // Evaluates every possible order of stops and scores them based on freshness, distance, and time, allowing the frontend to compare different routes.

    private static final int MIN_STOPS = 2;
    private static final int MAX_STOPS = 5;
    private static final int MAX_STOPS_ALL_ROUTES = 6;   // 6! = 720 orders, still instant

    public record Location(String id, String name, String type, double latitude, double longitude) {}
    public record Path(String from, String to, double distanceKm, double temperatureC) {}
    public record Dataset(List<Location> locations, List<Path> paths) {}

    public RouteController(DataLoader data) { // Constructor initializes the controller with the DataLoader, RouteSolver, and RouteEvaluator instances. Spring automatically injects the DataLoader instance when creating this controller.
        this.data = data;
        this.solver = new RouteSolver(data, new FreshnessCalculator(data));
        this.evaluator = new RouteEvaluator(data);
    }

    @GetMapping("/hello") // Maps HTTP GET requests to the /hello endpoint to this method, which returns a simple string response.
    public String hello() {
        return "It works!";
    }

    @GetMapping("/api/route")
    public RouteResult route(@RequestParam String start,
                             @RequestParam List<String> stops) /* Receives the start location and a list of stop locations */ {
        if (!data.exists(start) || !start.startsWith("F")) { // Checks if start does not exist, or if it does not start with "F" (indicating it is not a farm), then throw an exception.
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Start must be a farm (F0 to F3)");
        }
        if (stops.stream().anyMatch(s -> !data.exists(s) || !s.startsWith("M"))) { // Converts stops into a steam then checks if each stop exists and starts with "M" (indicating it is a market). If any stop fails this check, throw an exception.
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Stops must be markets (M0 to M5)");
        }
        if (stops.size() < MIN_STOPS || stops.size() > MAX_STOPS_ALL_ROUTES) { // Checks if the number of stops is less than the minimum or greater than the maximum allowed. If so, throw an exception.
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Choose " + MIN_STOPS + " to " + MAX_STOPS + " markets");
        }
        if (stops.size() != new HashSet<>(stops).size()) { // Converts the list of stops into a HashSet, which removes duplicates. If the size of the HashSet is different from the original list, it means there were duplicates, so throw an exception.
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate stops");
        }

        return solver.solve(start, stops); // Calls the RouteSolver's solve method with the validated start and stops, which returns a RouteResult containing the best route found, or an error message if no valid route exists.
    }

    // Every farm and market, and the distance and temperature of every connection (both directions).
    @GetMapping("/api/dataset")
    public Dataset dataset() { // Retrieves the complete dataset of locations (farms and markets) and paths (connections between them with distance and temperature) from the DataLoader, and returns it as a Dataset object for the frontend to use in visualizations or further processing.
        List<String> ids = data.ids();
        List<Location> locations = new ArrayList<>();
        for (String id : ids) {
            locations.add(new Location(id, data.name(id), data.type(id), data.latitude(id), data.longitude(id)));
        }

        List<Path> paths = new ArrayList<>();
        for (int a = 0; a < ids.size(); a++) {
            for (int b = 0; b < ids.size(); b++) {
                if (a != b && data.km(a, b) > 0) {
                    paths.add(new Path(ids.get(a), ids.get(b), data.km(a, b), data.temp(a, b)));
                }
            }
        }
        return new Dataset(locations, paths);
    }

    // Scores every stop order for the planner's comparison view.
    @GetMapping("/api/routes")
    public RouteEvaluator.Result routes(@RequestParam String start,
                                        @RequestParam List<String> stops,
                                        @RequestParam(defaultValue = "75") double threshold) {
        if (!data.exists(start) || !start.startsWith("F")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Start must be a farm (F0 to F3)");
        }
        if (stops.stream().anyMatch(s -> !data.exists(s) || !s.startsWith("M"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Stops must be markets (M0 to M5)");
        }
        if (stops.size() < MIN_STOPS || stops.size() > MAX_STOPS_ALL_ROUTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Choose " + MIN_STOPS + " to " + MAX_STOPS_ALL_ROUTES + " markets");
        }
        if (stops.size() != new HashSet<>(stops).size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate stops");
        }
        if (threshold < 0 || threshold > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Threshold must be 0 to 100");
        }

        return evaluator.evaluate(start, stops, threshold);
    }
}
