package edu.wilgabmelleocath.ds2_project;

public class FreshnessCalculator {

    public static final double ALPHA = 1.5;         // points lost per hour of travel
    public static final double BETA = 0.1;          // points lost per °C, per leg
    public static final double MIN_QUALITY = 75.0;  // freshness must stay above this

    private final DataLoader data; 

    public FreshnessCalculator(DataLoader data) {
        this.data = data; // Initialize the DataLoader instance
    }

    // Q(k): freshness after the k-th leg of the path
    public double quality(int[] path, int k) {
        if (k == 0) {
            return 100.0;                                        // base case: Q(0) = 100%
        }
        return quality(path, k - 1) - legLoss(path[k - 1], path[k]); // recursive case: Q(k) = Q(k-1) - loss from leg k
    }

    private double legLoss(int from, int to) {
        return ALPHA * data.hours(from, to) + BETA * data.temp(from, to);
    }
}