package edu.wilgabmelleocath.ds2_project;

import java.util.ArrayList;
import java.util.List;

/* Note: Check this agains since this isn't really the main logic, but an accessory
to be used for the frontend */


// Scores EVERY stop order (not just the best one) so the frontend can show and compare them all.
// Uses the same CSV data (DataLoader) and the same alpha/beta as FreshnessCalculator.
public class RouteEvaluator {

    public record Stop( // Represents a single stop in a route, including its id, distance, travel time, temperature, freshness before and after the leg, and whether it meets the freshness threshold.
            String id,
            double distanceKm,
            double hours,
            double temperatureC,
            double previous,        // freshness before this leg
            double timeLoss,        // ALPHA * hours
            double temperatureLoss, // BETA * temperature
            double quality,         // freshness after this leg
            boolean passing
    ) {}

    public record Route( // Represents a complete route, including the order of stops, details of each stop, total distance, total travel time, final freshness, and whether all stops meet the freshness threshold.
            List<String> order,     // market ids, in visiting order (the farm is not included)
            List<Stop> stops,
            double totalKm,
            double totalHours,
            double finalQuality,
            boolean passing,        // every stop is at or above the threshold
            String firstFailing     // id of the first stop below the threshold, or null
    ) {}

    public record Result(double alpha, double beta, List<Route> routes) {} // Represents the result of evaluating all possible routes, including the alpha and beta values used for freshness calculations and a list of all evaluated routes.

    private final DataLoader data;

    public RouteEvaluator(DataLoader data) {
        this.data = data;
    } // Uses the same CSV data (DataLoader) and the same alpha/beta as FreshnessCalculator.

    public Result evaluate(String start, List<String> markets, double threshold) {
        List<Route> routes = new ArrayList<>();
        permute(new ArrayList<>(markets), 0, order -> routes.add(score(start, order, threshold)));
        return new Result(FreshnessCalculator.ALPHA, FreshnessCalculator.BETA, routes);
    }

    private Route score(String start, List<String> order, double threshold) {
        List<Stop> stops = new ArrayList<>();
        double quality = 100.0;                                  // Q(0) = 100%
        double totalKm = 0;
        double totalHours = 0;
        String firstFailing = null;
        int from = data.index(start);

        for (String id : order) {
            int to = data.index(id);
            double hours = data.hours(from, to);
            double temperature = data.temp(from, to);
            double timeLoss = FreshnessCalculator.ALPHA * hours;
            double temperatureLoss = FreshnessCalculator.BETA * temperature;

            double previous = quality;
            quality = previous - (timeLoss + temperatureLoss);   // Q(k) = Q(k-1) - [alpha*h + beta*t]
            boolean passing = quality >= threshold;
            if (!passing && firstFailing == null) {
                firstFailing = id;
            }

            totalKm += data.km(from, to);
            totalHours += hours;
            stops.add(new Stop(id, data.km(from, to), hours, temperature,
                    previous, timeLoss, temperatureLoss, quality, passing));
            from = to;
        }

        return new Route(List.copyOf(order), stops, totalKm, totalHours, quality, firstFailing == null, firstFailing);
    }

    // Calls action once for every ordering of the list (in-place swapping).
    private void permute(List<String> items, int k, java.util.function.Consumer<List<String>> action) {
        if (k == items.size()) {
            action.accept(items);
            return;
        }
        for (int i = k; i < items.size(); i++) {
            java.util.Collections.swap(items, k, i);
            permute(items, k + 1, action);
            java.util.Collections.swap(items, k, i);
        }
    }
}
