package edu.wilgabmelleocath.ds2_project;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.util.List;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

class RouteSolverTest {

    private static RouteSolver solver;

    @BeforeAll
    static void setUp() throws IOException {
        DataLoader data = new DataLoader();
        solver = new RouteSolver(data, new FreshnessCalculator(data));
    }

    @Test
    void singleStopMatchesHandCalculation() {
        // F0 -> M4: 231.5 km = 4.63 h at 23.5 °C
        // 100 - (1.5 * 4.63 + 0.1 * 23.5) = 90.7
        RouteResult r = solver.solve("F0", List.of("M4"));
        assertTrue(r.valid());
        assertEquals(90.7, r.freshness().get(0), 0.1);
    }

    @Test
    void threeStopsFromF0() {
        RouteResult r = solver.solve("F0", List.of("M4", "M0", "M3"));
        assertTrue(r.valid());
        assertEquals(241.9, r.totalKm(), 0.1);
        assertEquals(84.9, r.freshness().get(2), 0.1);
    }

    @Test
    void allFiveMarketsStayAboveLimit() {
        RouteResult r = solver.solve("F0", List.of("M0", "M1", "M2", "M3", "M4"));
        assertTrue(r.valid());
        double last = r.freshness().get(r.freshness().size() - 1);
        assertTrue(last > 75.0);
    }
}