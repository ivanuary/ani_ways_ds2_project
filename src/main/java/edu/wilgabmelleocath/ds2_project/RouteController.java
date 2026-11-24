package edu.wilgabmelleocath.ds2_project;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class RouteController {

    private final DataLoader data;
    private final RouteSolver solver;
    private final RouteEvaluator evaluator;

    private static final int MIN_STOPS = 2;
    private static final int MAX_STOPS = 5;
    private static final int MAX_STOPS_ALL_ROUTES = 6;   // 6! = 720 orders, still instant

    public record Location(String id, String name, String type, double latitude, double longitude) {}
    public record Path(String from, String to, double distanceKm, double temperatureC) {}
    public record Dataset(List<Location> locations, List<Path> paths) {}

    public RouteController(DataLoader data) {
        this.data = data;
        this.solver = new RouteSolver(data, new FreshnessCalculator(data));
        this.evaluator = new RouteEvaluator(data);
    }

    @GetMapping("/hello")
    public String hello() {
        return "It works!";
    }

    @GetMapping("/api/route")
    public RouteResult route(@RequestParam String start,
                             @RequestParam List<String> stops) {
        if (!data.exists(start) || !start.startsWith("F")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Start must be a farm (F0 to F3)");
        }
        if (stops.stream().anyMatch(s -> !data.exists(s) || !s.startsWith("M"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Stops must be markets (M0 to M5)");
        }
        if (stops.size() < MIN_STOPS || stops.size() > MAX_STOPS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Choose " + MIN_STOPS + " to " + MAX_STOPS + " markets");
        }
        if (stops.size() != new HashSet<>(stops).size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate stops");
        }

        return solver.solve(start, stops);
    }

    // Every farm and market, and the distance and temperature of every connection (both directions).
    @GetMapping("/api/dataset")
    public Dataset dataset() {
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
