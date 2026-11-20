package edu.wilgabmelleocath.ds2_project;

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

    private static final int MIN_STOPS = 2;
    private static final int MAX_STOPS = 5;

    public RouteController(DataLoader data) {
        this.data = data;
        this.solver = new RouteSolver(data, new FreshnessCalculator(data));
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
}