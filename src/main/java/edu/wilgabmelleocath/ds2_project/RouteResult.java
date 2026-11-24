package edu.wilgabmelleocath.ds2_project;

import java.util.List;

public record RouteResult( // Represents the result of solving a route, including whether a valid route was found, the order of stops, total distance, freshness at each stop, and a message indicating success or failure.
        boolean valid,
        List<String> order,
        double totalKm,
        List<Double> freshness,
        String message
) {}