package edu.wilgabmelleocath.ds2_project;

import java.util.ArrayList;
import java.util.List;

public class RouteSolver {

    private final DataLoader data;
    private final FreshnessCalculator freshness;

    private record Candidate(int[] path, double km) {}

    public RouteSolver(DataLoader data, FreshnessCalculator freshness) {
        this.data = data;
        this.freshness = freshness;
    }

    public RouteResult solve(String start, List<String> stops) {
        int[] stopIdx = new int[stops.size()];
        for (int i = 0; i < stopIdx.length; i++) {
            stopIdx[i] = data.index(stops.get(i));
        }

        int[] path = new int[stopIdx.length + 1];
        path[0] = data.index(start);

        Candidate best = search(path, stopIdx, new boolean[stopIdx.length], 1, 0.0);

        if (best == null) {
            return new RouteResult(false, List.of(), 0, List.of(), "No valid route");
        }

        List<String> order = new ArrayList<>();
        for (int idx : best.path()) {
            order.add(data.id(idx));
        }

        List<Double> quality = new ArrayList<>();
        for (int k = 1; k < best.path().length; k++) {
            quality.add(round(freshness.quality(best.path(), k)));
        }

        return new RouteResult(true, order, round(best.km()), quality, "OK");
    }

    // Fills position k of the path with every unused stop, one at a time.
    // Returns the shortest valid complete route found below this point, or null.
    private Candidate search(int[] path, int[] stops, boolean[] used, int k, double km) {
        if (k == path.length) {
            return new Candidate(path.clone(), km);
        }

        Candidate best = null;
        for (int i = 0; i < stops.length; i++) {
            if (used[i]) continue;

            path[k] = stops[i];
            if (freshness.quality(path, k) <= FreshnessCalculator.MIN_QUALITY) {
                continue;                                  // too stale: skip every order starting like this
            }

            used[i] = true;
            Candidate c = search(path, stops, used, k + 1, km + data.km(path[k - 1], path[k]));
            used[i] = false;

            if (c != null && (best == null || c.km() < best.km())) {
                best = c;
            }
        }
        return best;
    }

    private double round(double value) {
        return Math.round(value * 10) / 10.0;
    }
}