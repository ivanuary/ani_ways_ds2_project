package edu.wilgabmelleocath.ds2_project;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.util.Comparator;
import java.util.List;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

class RouteEvaluatorTest {

    private static DataLoader data;
    private static RouteEvaluator evaluator;

    @BeforeAll
    static void setUp() throws IOException {
        data = new DataLoader();
        evaluator = new RouteEvaluator(data);
    }

    @Test
    void returnsEveryStopOrder() {
        RouteEvaluator.Result result = evaluator.evaluate("F0", List.of("M0", "M1", "M2"), 75);
        assertEquals(6, result.routes().size());                 // 3! orders
    }

    @Test
    void firstLegMatchesHandCalculation() {
        // F0 -> M4: 231.5 km = 4.63 h at 23.5 °C, 100 - (1.5 * 4.63 + 0.1 * 23.5) = 90.7
        RouteEvaluator.Route route = evaluator.evaluate("F0", List.of("M4", "M0"), 75).routes().stream()
                .filter(r -> r.order().get(0).equals("M4")).findFirst().orElseThrow();
        assertEquals(90.7, route.stops().get(0).quality(), 0.1);
        assertEquals(231.5, route.stops().get(0).distanceKm(), 0.001);
    }

    @Test
    void thresholdMarksFailingStops() {
        RouteEvaluator.Result strict = evaluator.evaluate("F0", List.of("M0", "M1"), 100);
        assertTrue(strict.routes().stream().noneMatch(RouteEvaluator.Route::passing));
        assertTrue(strict.routes().stream().allMatch(r -> r.firstFailing() != null));
    }

    @Test
    void shortestPassingRouteAgreesWithSolver() {
        List<String> stops = List.of("M0", "M1", "M2", "M3");
        // The solver requires quality above 75, so use a threshold just over it.
        double km = evaluator.evaluate("F0", stops, 75.0000001).routes().stream()
                .filter(RouteEvaluator.Route::passing)
                .min(Comparator.comparingDouble(RouteEvaluator.Route::totalKm))
                .orElseThrow().totalKm();

        RouteResult best = new RouteSolver(data, new FreshnessCalculator(data)).solve("F0", stops);
        assertEquals(best.totalKm(), km, 0.1);
    }
}
