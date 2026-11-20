package edu.wilgabmelleocath.ds2_project;

import java.util.List;

public record RouteResult(
        boolean valid,
        List<String> order,
        double totalKm,
        List<Double> freshness,
        String message
) {}