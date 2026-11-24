package edu.wilgabmelleocath.ds2_project;

import java.util.ArrayList;
import java.util.List;

public class RouteSolver {

    private final DataLoader data;
    private final FreshnessCalculator freshness;

    private record Candidate(int[] path, double km) {} // A route candidate, including the order of stops (as indices) and the total distance in kilometers.

    public RouteSolver(DataLoader data, FreshnessCalculator freshness) {
        this.data = data;
        this.freshness = freshness;
    }

    public RouteResult solve(String start, List<String> stops) {
        int[] stopIdx = new int[stops.size()];
        for (int i = 0; i < stopIdx.length; i++) {
            stopIdx[i] = data.index(stops.get(i)); // Converts stop ids to their corresponding indices
        }

        int[] path = new int[stopIdx.length + 1];
        path[0] = data.index(start); // Prepare the path array with the starting location index at position 0, and the rest of the positions will be filled with market indices during the search.

        Candidate best = search(path, stopIdx, new boolean[stopIdx.length], 1, 0.0); // Search for the best route starting from the first market (k=1) with an initial distance of 0.0 km.

        if (best == null) { // If no valid route was found (i.e., all possible routes resulted in freshness below the minimum threshold), return a RouteResult indicating failure with an empty order, 0 distance, and an appropriate message.
            return new RouteResult(false, List.of(), 0, List.of(), "No valid route");
        }

        List<String> order = new ArrayList<>();
        for (int idx : best.path()) {
            order.add(data.id(idx)); // Convert the indices of the best path back to their corresponding location ids for the final order of stops.
        }

        List<Double> quality = new ArrayList<>();
        for (int k = 1; k < best.path().length; k++) {
            quality.add(round(freshness.quality(best.path(), k))); // Calculate the freshness quality at each stop in the best path and round it to one decimal place for display.
        }

        return new RouteResult(true, order, round(best.km()), quality, "OK"); // Return a RouteResult indicating success with the best order of stops, total distance, freshness at each stop, and a success message.
    }

    // Fills position k of the path with every unused stop, one at a time.
    // Returns the shortest valid complete route found below this point, or null.
    private Candidate search(int[] path, int[] stops, boolean[] used, int k, double km) {
        if (k == path.length) {
            return new Candidate(path.clone(), km);
        } // If all positions in the path are filled, return a new Candidate with the current path and total distance.

        Candidate best = null;
        for (int i = 0; i < stops.length; i++) {
            if (used[i]) continue; // Skip this market if it has already been used in the current path.

            path[k] = stops[i];
            if (freshness.quality(path, k) <= FreshnessCalculator.MIN_QUALITY) {
                continue;                                  // too stale: skip every order starting like this
            }

            used[i] = true;
            Candidate c = search(path, stops, used, k + 1, km + data.km(path[k - 1], path[k])); // Recursively search for the next position in the path, adding the distance from the previous stop to the current stop to the total distance.
            used[i] = false; // Backtrack: mark this market as unused for the next iterations.

            if (c != null && (best == null || c.km() < best.km())) { // Keeps track of the best candidate found so far, comparing total distances to find the shortest valid route.
                best = c;
            }
        }
        return best;
    }

    private double round(double value) {
        return Math.round(value * 10) / 10.0;
    }
}