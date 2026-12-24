/* The spending map, made finer for places of your own. Everything here is optional: without it other countries are drawn a little coarser, with their name instead of a flag.
   MN_REGIONS   finer coastlines: [{ name, lon0, lat1, step, w, h, rb, land }], one bit for each point, rows from the north, base64
   MN_FLAGS     country code -> image address (data:image/svg+xml;base64,...). flag-icons is a free source
   MN_START     [longitude, latitude] the map opens on. Without it: the place abroad with most spending, otherwise home */
window.MN_REGIONS = [];
