package edu.wilgabmelleocath.ds2_project;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

import org.springframework.core.io.ClassPathResource; // To Retrieve files from the resources folder
import org.springframework.stereotype.Component;

// Acts as a data manager for the rest of the application. Loads the CSV files and provides access to the data.

@Component // Allows Spring to manage this class as a singleton and inject it into other classes (like RouteController).
public class DataLoader {

    private static final double SPEED_KMH = 50.0;

    private final List<String> ids = new ArrayList<>();
    private final Map<String, Integer> indexOf = new HashMap<>(); // Maps location id to its index in the ids list
    private final Map<String, String> names = new HashMap<>(); // Maps location id to its name
    private final Map<String, String> types = new HashMap<>(); // Maps location id to its type
    private final Map<String, double[]> coordinates = new HashMap<>();   // Maps location id to its coordinates {latitude, longitude}
    private final double[][] km; // Maps location indices to the distance in kilometers between them
    private final double[][] temp; // Maps location indices to the temperature in degrees Celsius between them

    public DataLoader() throws IOException { // Constructor loads the CSV files when the application starts
        for (String[] row : readCsv("data/locations.csv")) { // Load each row in the CSV as a string array, where each element is a column value. The first row is the header and is skipped.
            indexOf.put(row[0], ids.size()); // Maps the location (first column) to its index in the ids list (the current size of the list).
            ids.add(row[0]); // Adds the location id to the list of ids, which adds +1 to the side for ids.size() for the next row.
            names.put(row[0], row[1]); // location id, location name
            types.put(row[0], row[2]); // location id, location type
            coordinates.put(row[0], new double[] {Double.parseDouble(row[3]), Double.parseDouble(row[4])}); // Location id, {Latitude, Longitude}
        }

        int n = ids.size();
        km = new double[n][n];
        temp = new double[n][n];

        // Load path distances and temperatures into bidirectional matrices from CSV.
        List<String[]> paths = readCsv("data/paths.csv");
        for (String[] row : paths) {
            int a = indexOf.get(row[0]);
            int b = indexOf.get(row[1]); // Get the indices of the two locations in the row
            double distance = Double.parseDouble(row[2]);
            double degrees = Double.parseDouble(row[3]); // Get the distance and temperature from the row

            // a = Fi, b = Mi
            km[a][b] = distance;
            km[b][a] = distance; // Distance is symmetric, so we store it in both directions
            temp[a][b] = degrees;
            temp[b][a] = degrees; // Temperature is symmetric, so we store it in both directions
        }

        System.out.println("Loaded " + n + " locations and " + paths.size() + " paths");
    }

    private List<String[]> readCsv(String path) throws IOException { // Reads a CSV file from the resources folder and returns a list of string arrays, where each array represents a row in the CSV. The first row (header) is skipped.
        List<String[]> rows = new ArrayList<>();
        ClassPathResource file = new ClassPathResource(path);
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) { // Use UTF-8 encoding to read the file, which is the standard encoding for CSV files.
            reader.readLine(); // Skip the header row
            String line;
            while ((line = reader.readLine()) != null) { // Read each line of the CSV file until the end (null). Each line is a row in the CSV file.
                if (line.isBlank()) continue; // Skip blank lines, which can occur at the end of the file or between rows. This prevents errors when splitting the line into columns.
                String[] parts = line.split(","); // Split the line into columns using a comma as the delimiter. This creates an array of strings, where each element is a column value.
                for (int i = 0; i < parts.length; i++) {
                    parts[i] = parts[i].trim(); // Remove leading and trailing whitespace from each column value.
                }
                rows.add(parts); // Add the array of column values to the list of rows, which will be returned at the end of the method.
            }
        }
        return rows;
    }

    // Note: Renamed methods to be more intuitive and consistent with the rest of the codebase. For example, "getIndex" is now "index", "getId" is now "id", etc. This makes the code easier to read and understand, especially for new developers joining the project.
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