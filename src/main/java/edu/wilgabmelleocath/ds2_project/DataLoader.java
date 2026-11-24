package edu.wilgabmelleocath.ds2_project;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

@Component
public class DataLoader {

    private static final double SPEED_KMH = 50.0;

    private final List<String> ids = new ArrayList<>();
    private final Map<String, Integer> indexOf = new HashMap<>();
    private final Map<String, String> names = new HashMap<>();
    private final Map<String, String> types = new HashMap<>();
    private final Map<String, double[]> coordinates = new HashMap<>();   // {latitude, longitude}
    private final double[][] km;
    private final double[][] temp;

    public DataLoader() throws IOException {
        for (String[] row : readCsv("data/locations.csv")) {
            indexOf.put(row[0], ids.size());
            ids.add(row[0]);
            names.put(row[0], row[1]);
            types.put(row[0], row[2]);
            coordinates.put(row[0], new double[] {Double.parseDouble(row[3]), Double.parseDouble(row[4])});
        }

        int n = ids.size();
        km = new double[n][n];
        temp = new double[n][n];

        List<String[]> paths = readCsv("data/paths.csv");
        for (String[] row : paths) {
            int a = indexOf.get(row[0]);
            int b = indexOf.get(row[1]);
            double distance = Double.parseDouble(row[2]);
            double degrees = Double.parseDouble(row[3]);

            km[a][b] = distance;
            km[b][a] = distance;
            temp[a][b] = degrees;
            temp[b][a] = degrees;
        }

        System.out.println("Loaded " + n + " locations and " + paths.size() + " paths");
    }

    private List<String[]> readCsv(String path) throws IOException {
        List<String[]> rows = new ArrayList<>();
        ClassPathResource file = new ClassPathResource(path);
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            reader.readLine();
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.isBlank()) continue;
                String[] parts = line.split(",");
                for (int i = 0; i < parts.length; i++) {
                    parts[i] = parts[i].trim();
                }
                rows.add(parts);
            }
        }
        return rows;
    }

    public boolean exists(String id) { return indexOf.containsKey(id); }
    public int index(String id)      { return indexOf.get(id); }
    public String id(int index)      { return ids.get(index); }
    public String name(String id)    { return names.get(id); }
    public String type(String id)    { return types.get(id); }
    public double latitude(String id)  { return coordinates.get(id)[0]; }
    public double longitude(String id) { return coordinates.get(id)[1]; }
    public List<String> ids()        { return List.copyOf(ids); }
    public double km(int a, int b)   { return km[a][b]; }
    public double hours(int a, int b){ return km[a][b] / SPEED_KMH; }
    public double temp(int a, int b) { return temp[a][b]; }
}