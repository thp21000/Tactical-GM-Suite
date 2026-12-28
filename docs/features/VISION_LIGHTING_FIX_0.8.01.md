# Raster fixture correction

The 0.8.00 pixel regression uses a source with a radius of two grid cells at 100 pixels per cell. Expand the test surface to 512 pixels and place the outside sample at (500,500), safely beyond the 200-pixel light radius. No runtime change from 0.8.00. Deployment and live validation are still required.
