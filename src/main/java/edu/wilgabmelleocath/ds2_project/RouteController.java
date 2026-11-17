package edu.wilgabmelleocath.ds2_project;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class RouteController {

    @GetMapping("/hello")
    public String hello() {
        return "It works!";
    }
}