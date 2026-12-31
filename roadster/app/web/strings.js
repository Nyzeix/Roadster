"use strict";
const strings = {
  title: {
    fr: "Roadster · Balades en boucle",
    en: "Roadster · Scenic drives",
  },
  home: {
    fr: "Roadster, accueil",
    en: "Roadster home",
  },
  explore: {
    fr: "Explorer",
    en: "Explore",
  },
  book: {
    fr: "Mon carnet",
    en: "My trips",
  },
  language: {
    fr: "Langue",
    en: "Language",
  },
  location: {
    fr: "Mon départ",
    en: "Start point",
  },
  opening: {
    fr: "Ouverture de Roadster…",
    en: "Opening Roadster…",
  },
  credits: {
    fr: "Tracés et lieux © IGN, BD TOPO® · Communes",
    en: "Routes and places © IGN, BD TOPO® · Towns",
  },
  weather: {
    fr: "Météo",
    en: "Weather",
  },
  mapUnavailable: {
    fr: "Fond indisponible",
    en: "Map unavailable",
  },
  maps: {
    fr: "Cartes",
    en: "Maps",
  },
  disclaimer: {
    fr: "Les durées et conditions sont indicatives. Vérifie la météo, la signalisation, les horaires et les accès avant de partir.",
    en: "Times and forecasts are estimates. Check the weather, road signs, opening hours and access before setting off.",
  },
  unavailable: {
    fr: "Roadster est indisponible. Réessaie dans un instant.",
    en: "Roadster is unavailable. Try again in a moment.",
  },
  removeLike: {
    fr: "Retirer des favoris",
    en: "Remove from favourites",
  },
  addLike: {
    fr: "Ajouter aux favoris",
    en: "Add to favourites",
  },
  alreadyDone: {
    fr: "Déjà parcourue",
    en: "Completed",
  },
  markDone: {
    fr: "Marquer comme parcourue",
    en: "Mark as completed",
  },
  poor: {
    fr: "Conditions défavorables",
    en: "Poor conditions",
  },
  best: {
    fr: "Meilleur créneau de la semaine",
    en: "Best time this week",
  },
  todaySlot: {
    fr: "Créneau du jour",
    en: "Best time to go",
  },
  plan: {
    fr: "Préparer une balade",
    en: "Plan a drive",
  },
  noDaylight: {
    fr: "Plus de créneau de jour pour la durée de ces boucles.",
    en: "There’s not enough daylight left for these routes.",
  },
  pending: {
    fr: "Prévisions en attente pour cette sélection.",
    en: "Waiting for forecasts for these routes.",
  },
  view: {
    fr: "Voir la balade",
    en: "View route",
  },
  today: {
    fr: "Aujourd’hui",
    en: "Today",
  },
  none: {
    fr: "Indisponible",
    en: "Unavailable",
  },
  noSlot: {
    fr: "Sans créneau",
    en: "No time slot",
  },
  short: {
    fr: "Petite boucle",
    en: "Short loop",
  },
  half: {
    fr: "Demi-journée",
    en: "Half day",
  },
  long: {
    fr: "Grande balade",
    en: "Long drive",
  },
  stops: {
    fr: "{count} pauses",
    en: "{count} stops",
  },
  stop: {
    fr: "{count} pause",
    en: "{count} stop",
  },
  rural: {
    fr: "{value} % hors zone urbaine",
    en: "{value}% outside urban areas",
  },
  completed: {
    fr: "Parcourue",
    en: "Completed",
  },
  details: {
    fr: "Détails de {title}",
    en: "View details for {title}",
  },
  roundTrip: {
    fr: "Départ et retour · {town}",
    en: "Start and finish · {town}",
  },
  zoomIn: {
    fr: "Zoom avant",
    en: "Zoom in",
  },
  zoomOut: {
    fr: "Zoom arrière",
    en: "Zoom out",
  },
  closePopup: {
    fr: "Fermer l’infobulle",
    en: "Close popup",
  },
  liked: {
    fr: "Favoris",
    en: "Favourites",
  },
  done: {
    fr: "Parcourues",
    en: "Completed",
  },
  from: {
    fr: "Boucles au départ de {town}",
    en: "Loops from {town}",
  },
  durations: {
    fr: "Durées avec pauses · Parcours renouvelés chaque semaine",
    en: "Times include stops · New routes every week",
  },
  new: {
    fr: "Nouvelles boucles",
    en: "New routes",
  },
  region: {
    fr: "Yvelines et alentours",
    en: "Yvelines and nearby areas",
  },
  welcome: {
    fr: "Prendre la route",
    en: "Hit the road",
  },
  intro: {
    fr: "Trois idées de balade, des pauses en chemin et les meilleurs créneaux météo de la semaine.",
    en: "Three scenic drives, places to stop and the best times to go this week.",
  },
  choose: {
    fr: "Choisir le départ",
    en: "Choose a start point",
  },
  emptyLiked: {
    fr: "Garde tes prochaines escapades",
    en: "Save a drive for later",
  },
  emptyDone: {
    fr: "Tes souvenirs de route",
    en: "Your past drives",
  },
  likeHint: {
    fr: "Utilise le cœur sur une boucle pour la retrouver ici.",
    en: "Tap the heart on a route to save it here.",
  },
  doneHint: {
    fr: "Depuis une fiche, marque la balade comme parcourue.",
    en: "Open a route and mark it as completed to see it here.",
  },
  weatherHint: {
    fr: "Pour chaque jour, la météo résume le meilleur créneau parmi les boucles. La pluie et le vent indiquent les valeurs maximales prévues.",
    en: "Each day shows the best time across all routes. Rain probability and wind speed are the highest values forecast along the way.",
  },
  updated: {
    fr: "Relevé à {time}.",
    en: "Updated at {time}.",
  },
  close: {
    fr: "Fermer",
    en: "Close",
  },
  startPoint: {
    fr: "Point de départ",
    en: "Start point",
  },
  startHint: {
    fr: "Choisis une commune des Yvelines ou des environs. La boucle part du secteur de la mairie et y revient.",
    en: "Choose a town in or near the Yvelines. Your drive starts and ends near the town hall.",
  },
  town: {
    fr: "Commune",
    en: "Town",
  },
  townName: {
    fr: "Nom de la commune",
    en: "Town name",
  },
  privacy: {
    fr: "Les routes sont calculées par l’IGN et les prévisions par Open-Meteo avec les coordonnées des lieux. Le départ est mémorisé dans Roadster. Aucun calendrier nécessaire.",
    en: "IGN and Open-Meteo use place coordinates to calculate routes and forecasts. Roadster remembers your start point. No calendar needed.",
  },
  find: {
    fr: "Trouver mes boucles",
    en: "Find routes",
  },
  invalidTown: {
    fr: "Sélectionne une commune de la liste.",
    en: "Select a town from the list.",
  },
  driving: {
    fr: "{time} de route",
    en: "{time} driving",
  },
  breaks: {
    fr: "{time} de pauses",
    en: "{time} at stops",
  },
  motorways: {
    fr: "Sans autoroute",
    en: "No motorways",
  },
  range: {
    fr: "{low} à {high} °C",
    en: "{low} to {high} °C",
  },
  gusts: {
    fr: "Rafales {speed} km/h",
    en: "Gusts {speed} km/h",
  },
  departure: {
    fr: "Départ",
    en: "Start",
  },
  leaveAt: {
    fr: "Départ",
    en: "Leave at",
  },
  noWeather: {
    fr: "Aucun créneau météo disponible pour cette sélection.",
    en: "No forecast is available for this route and day.",
  },
  gpx: {
    fr: "Trace GPX",
    en: "GPX track",
  },
  gpxHint: {
    fr: "Le GPX conserve le tracé IGN. Google Maps recalcule la route entre les étapes et peut la modifier.",
    en: "The GPX file keeps the IGN track. Google Maps recalculates the route between stops and may take different roads.",
  },
  itinerary: {
    fr: "Carnet de route",
    en: "Itinerary",
  },
  gap: {
    fr: "Point d’intérêt à environ {metres} m du tracé à vol d’oiseau.",
    en: "This stop is about {metres} m from the route in a straight line.",
  },
  return: {
    fr: "Retour à {town}",
    en: "Back to {town}",
  },
  access: {
    fr: "Les étapes sont des repères routiers. Vérifie le stationnement, les accès et les horaires sur place.",
    en: "Stops mark points on the road. Check parking, access and opening hours locally.",
  },
  traffic: {
    fr: "Temps hors trafic",
    en: "Times exclude traffic",
  },
  offline: {
    fr: "Connexion indisponible.",
    en: "Connection unavailable.",
  },
  retry: {
    fr: "Réessayer",
    en: "Try again",
  },
  saved: {
    fr: "Ajoutée aux favoris",
    en: "Added to favourites",
  },
  removed: {
    fr: "Retirée des favoris",
    en: "Removed from favourites",
  },
  recorded: {
    fr: "Balade enregistrée",
    en: "Drive marked as completed",
  },
  forgotten: {
    fr: "Balade retirée de l’historique",
    en: "Drive removed from history",
  },
  waiting: {
    fr: "En attente de Roadster…",
    en: "Waiting for Roadster…",
  },
  rain: {
    fr: "Risque de pluie",
    en: "Chance of rain",
  },
  wind: {
    fr: "Vent",
    en: "Wind speed",
  },
  temperature: {
    fr: "Température moyenne",
    en: "Average temperature",
  },
};
