package edu.wilgabmelleocath.ds2_project;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication // Marks this class as the main entry point for the Spring Boot application. It enables auto-configuration, component scanning, and other features.
public class Ds2ProjectApplication {

	public static void main(String[] args) {
		SpringApplication.run(Ds2ProjectApplication.class, args); // Starts the Spring Boot application, which sets up the embedded web server and initializes all components (like controllers and services).
	}

}
