package com.tripplanner.config;

import com.tripplanner.itinerary.service.PhotoStorageService;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Sert les photos téléversées (noms aléatoires non devinables) sous /uploads/**. */
@Configuration
public class StaticResourcesConfig implements WebMvcConfigurer {

    private final PhotoStorageService storage;

    public StaticResourcesConfig(PhotoStorageService storage) {
        this.storage = storage;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/uploads/**")
                .addResourceLocations(storage.root().toUri().toString().replaceFirst("/?$", "/"));
    }
}
