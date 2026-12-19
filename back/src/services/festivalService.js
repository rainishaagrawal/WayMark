import Festival from "../models/Festival.js";
import { findOrCreateDestinationByName } from "./destinationService.js";
import { getDestinationImage } from "../utils/destinationImageHelper.js";
import { escapeRegex } from "../utils/regexHelper.js";

/**
 * Festival Service - was missing a controller/service/routes entirely in the
 * original backend even though the Festival model existed. Adds global
 * festival listing + search (point 18).
 */
const CURATED_FESTIVALS = [
  {
    name: "Gion Matsuri Festival",
    destinationName: "Kyoto, Japan",
    description: "Japan's most famous festival featuring grand float parades, traditional kimono dances & evening lantern street markets.",
    start: "2026-07-01", end: "2026-07-31",
    category: "CULTURAL",
  },
  {
    name: "Carnival of Venice",
    destinationName: "Venice, Italy",
    description: "Opulent masquerade balls, elaborate historic Venetian masks & grand canal gondola pageantry.",
    start: "2026-02-03", end: "2026-02-17",
    category: "CULTURAL",
  },
  {
    name: "Songkran Water Festival",
    destinationName: "Bangkok, Thailand",
    description: "Thailand's traditional New Year celebration with citywide water fights and temple blessings.",
    start: "2026-04-13", end: "2026-04-15",
    category: "SEASONAL",
  },
  {
    name: "Oktoberfest",
    destinationName: "Munich, Germany",
    description: "The world's largest beer festival with traditional Bavarian food, music, and folk costumes.",
    start: "2026-09-19", end: "2026-10-04",
    category: "FOOD",
  },
  {
    name: "Diwali Festival of Lights",
    destinationName: "Jaipur, India",
    description: "The festival of lights celebrated with fireworks, oil lamps, sweets, and vibrant street decorations.",
    start: "2026-11-08", end: "2026-11-12",
    category: "RELIGIOUS",
  },
  {
    name: "Rio Carnival",
    destinationName: "Rio de Janeiro, Brazil",
    description: "The world's biggest carnival with samba parades, elaborate costumes, and street parties.",
    start: "2026-02-13", end: "2026-02-18",
    category: "MUSIC",
  },
  {
    name: "Cherry Blossom Festival",
    destinationName: "Tokyo, Japan",
    description: "Celebrating the seasonal bloom of sakura trees with hanami picnics across the city's parks.",
    start: "2026-03-20", end: "2026-04-10",
    category: "SEASONAL",
  },
  {
    name: "Edinburgh Fringe Festival",
    destinationName: "Edinburgh, Scotland",
    description: "The world's largest arts festival featuring theatre, comedy, dance, and music performances.",
    start: "2026-08-07", end: "2026-08-31",
    category: "MUSIC",
  },
  {
    name: "Dia de los Muertos",
    destinationName: "Mexico City, Mexico",
    description: "A vibrant celebration honoring deceased loved ones with altars, marigolds, and sugar skull art.",
    start: "2026-11-01", end: "2026-11-02",
    category: "CULTURAL",
  },
  {
    name: "Chinese New Year",
    destinationName: "Beijing, China",
    description: "Lunar New Year celebrations with lion dances, red lanterns, fireworks, and family feasts.",
    start: "2026-02-17", end: "2026-03-03",
    category: "SEASONAL",
  },
  {
    name: "Holi Festival of Colors",
    destinationName: "Mathura, India",
    description: "The vibrant Hindu festival of spring where crowds throw colored powder and water at each other in joyous celebration.",
    start: "2026-03-03", end: "2026-03-04",
    category: "CULTURAL",
  },
  {
    name: "La Tomatina",
    destinationName: "Buñol, Spain",
    description: "The world's biggest food fight featuring tens of thousands of participants throwing over-ripe tomatoes in the streets.",
    start: "2026-08-26", end: "2026-08-26",
    category: "FOOD",
  },
  {
    name: "Mardi Gras",
    destinationName: "New Orleans, USA",
    description: "Famous carnival celebration with elaborate parade floats, colorful beads, jazz music, and lively street parties in the French Quarter.",
    start: "2026-02-17", end: "2026-02-17",
    category: "MUSIC",
  },
  {
    name: "Glastonbury Festival",
    destinationName: "Somerset, UK",
    description: "A legendary five-day festival of contemporary performing arts, music, dance, comedy, and theatre in the English countryside.",
    start: "2026-06-24", end: "2026-06-28",
    category: "MUSIC",
  },
  {
    name: "Sapporo Snow Festival",
    destinationName: "Sapporo, Japan",
    description: "Spectacular winter festival featuring massive, intricate ice and snow sculptures illuminating the city parks.",
    start: "2026-02-04", end: "2026-02-11",
    category: "SEASONAL",
  },
  {
    name: "Cannes Film Festival",
    destinationName: "Cannes, France",
    description: "An exclusive, glamorous international film festival previewing new films of all genres from around the world.",
    start: "2026-05-12", end: "2026-05-23",
    category: "CULTURAL",
  },
  {
    name: "Coachella Valley Music and Arts Festival",
    destinationName: "Indio, USA",
    description: "Massive desert music festival featuring top musical artists, massive art installations, and celebrity attendees.",
    start: "2026-04-10", end: "2026-04-19",
    category: "MUSIC",
  },
  { name: "Day of the Dead", destinationName: "Oaxaca, Mexico", description: "Traditional Mexican holiday honoring deceased loved ones.", start: "2026-10-31", end: "2026-11-02", category: "CULTURAL" },
  { name: "Tomorrowland", destinationName: "Boom, Belgium", description: "One of the world's largest and most notable music festivals.", start: "2026-07-17", end: "2026-07-26", category: "MUSIC" },
  { name: "Burning Man", destinationName: "Black Rock City, USA", description: "A unique event focused on community, art, self-expression, and self-reliance.", start: "2026-08-30", end: "2026-09-07", category: "CULTURAL" },
  { name: "Pingxi Lantern Festival", destinationName: "New Taipei City, Taiwan", description: "Thousands of sky lanterns are released into the night sky.", start: "2026-03-03", end: "2026-03-03", category: "CULTURAL" },
  { name: "Harbin Ice and Snow Festival", destinationName: "Harbin, China", description: "The largest ice and snow festival in the world.", start: "2026-01-05", end: "2026-02-28", category: "SEASONAL" },
  { name: "Saint Patrick's Day", destinationName: "Dublin, Ireland", description: "Cultural and religious celebration held on the traditional death date of Saint Patrick.", start: "2026-03-17", end: "2026-03-17", category: "CULTURAL" },
  { name: "Boryeong Mud Festival", destinationName: "Boryeong, South Korea", description: "An annual festival which takes place during the summer, featuring mud baths and mud slides.", start: "2026-07-17", end: "2026-07-26", category: "SEASONAL" },
  { name: "Albuquerque International Balloon Fiesta", destinationName: "Albuquerque, USA", description: "A yearly hot air balloon festival that takes place during early October.", start: "2026-10-03", end: "2026-10-11", category: "SEASONAL" },
  { name: "Sundance Film Festival", destinationName: "Park City, USA", description: "The largest independent film festival in the United States.", start: "2026-01-22", end: "2026-02-01", category: "CULTURAL" },
  { name: "Kumbh Mela", destinationName: "Prayagraj, India", description: "A mass Hindu pilgrimage of faith in which Hindus gather to bathe in a sacred or holy river.", start: "2026-01-14", end: "2026-02-26", category: "RELIGIOUS" },
  { name: "Fuji Rock Festival", destinationName: "Naeba, Japan", description: "An annual rock festival held in Naeba Ski Resort.", start: "2026-07-24", end: "2026-07-26", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/d/d5/FujiGreenStage.jpg" },
  { name: "Lollapalooza", destinationName: "Chicago, USA", description: "An annual four-day music festival held in Grant Park.", start: "2026-07-30", end: "2026-08-02", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/a/a6/Miley_Cyrus_no_palco_do_Lollapalooza_Brasil_2022.jpg" },
  { name: "Ultra Music Festival", destinationName: "Miami, USA", description: "An annual outdoor electronic music festival.", start: "2026-03-27", end: "2026-03-29", category: "MUSIC" },
  { name: "Comic-Con International", destinationName: "San Diego, USA", description: "A comic book convention and multigenre entertainment event.", start: "2026-07-23", end: "2026-07-26", category: "CULTURAL" },
  { name: "Notting Hill Carnival", destinationName: "London, UK", description: "An annual Caribbean carnival event.", start: "2026-08-30", end: "2026-08-31", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f7/Notting_Hill_Carnival_2018_%283%29.jpg/960px-Notting_Hill_Carnival_2018_%283%29.jpg" },
  { name: "Bermuda Carnival", destinationName: "Hamilton, Bermuda", description: "A vibrant Caribbean carnival celebration.", start: "2026-06-12", end: "2026-06-15", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/6/67/Carnival_Costume_in_Trinidad.jpg" },
  { name: "Calgary Stampede", destinationName: "Calgary, Canada", description: "An annual rodeo, exhibition, and festival.", start: "2026-07-03", end: "2026-07-12", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/0/05/StampedeRodeo2002.JPG" },
  { name: "Inti Raymi", destinationName: "Cusco, Peru", description: "A religious ceremony of the Inca Empire in honor of the sun god Inti.", start: "2026-06-24", end: "2026-06-24", category: "RELIGIOUS" },
  { name: "Pushkar Camel Fair", destinationName: "Pushkar, India", description: "An annual multi-day livestock fair and cultural fete.", start: "2026-11-15", end: "2026-11-23", category: "CULTURAL" },
  { name: "Vivid Sydney", destinationName: "Sydney, Australia", description: "An annual festival of light, music and ideas.", start: "2026-05-22", end: "2026-06-13", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/0/02/Vivid_Sydney_2024_-_Bright_Lights_Big_City.jpg" },
  { name: "White Nights Festival", destinationName: "St. Petersburg, Russia", description: "An annual international arts festival during the season of the midnight sun.", start: "2026-05-26", end: "2026-07-23", category: "CULTURAL" },
  { name: "Montreux Jazz Festival", destinationName: "Montreux, Switzerland", description: "A music festival held annually in Switzerland, on the Lake Geneva shoreline.", start: "2026-07-03", end: "2026-07-18", category: "MUSIC" },
  { name: "Roskilde Festival", destinationName: "Roskilde, Denmark", description: "A Danish music festival held south of Roskilde.", start: "2026-06-27", end: "2026-07-04", category: "MUSIC" },
  { name: "Sziget Festival", destinationName: "Budapest, Hungary", description: "One of the largest music and cultural festivals in Europe.", start: "2026-08-05", end: "2026-08-11", category: "MUSIC" },
  { name: "Hellfest", destinationName: "Clisson, France", description: "A French rock festival focusing on heavy metal music.", start: "2026-06-19", end: "2026-06-21", category: "MUSIC" },
  { name: "Electric Daisy Carnival", destinationName: "Las Vegas, USA", description: "A globally renowned electronic dance music festival.", start: "2026-05-15", end: "2026-05-17", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/Sven_Vath_playing_at_Amnesia.JPG/960px-Sven_Vath_playing_at_Amnesia.JPG" },
  { name: "Taste of Chicago", destinationName: "Chicago, USA", description: "The world's largest food festival.", start: "2026-07-08", end: "2026-07-12", category: "FOOD" },
  { name: "Pizzafest", destinationName: "Naples, Italy", description: "A celebration of pizza in its birthplace.", start: "2026-09-04", end: "2026-09-13", category: "FOOD", image: "https://upload.wikimedia.org/wikipedia/commons/5/57/Neapolitan_pizza_at_Trappica_%2848701940197%29.jpg" },
  { name: "Salon du Chocolat", destinationName: "Paris, France", description: "A yearly trade fair for the international chocolate industry.", start: "2026-10-28", end: "2026-11-01", category: "FOOD" },
  { name: "Melbourne Food and Wine Festival", destinationName: "Melbourne, Australia", description: "A gastronomic event celebrating food and wine.", start: "2026-03-13", end: "2026-03-22", category: "FOOD" },
  { name: "Strasbourg Christmas Market", destinationName: "Strasbourg, France", description: "One of the oldest and most famous Christmas markets in Europe.", start: "2026-11-27", end: "2026-12-30", category: "CULTURAL" },
  { name: "Sunburn Festival", destinationName: "Goa, India", description: "Asia's biggest electronic dance music festival on the beaches of Goa.", start: "2026-12-27", end: "2026-12-29", category: "MUSIC" },
  { name: "Hornbill Festival", destinationName: "Kohima, India", description: "The 'Festival of Festivals' showcasing the rich culture of Nagaland tribes.", start: "2026-12-01", end: "2026-12-10", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Kapamodzu.jpg/960px-Kapamodzu.jpg" },
  { name: "Mevlana Whirling Dervishes Festival", destinationName: "Konya, Turkey", description: "A spiritual and mesmerizing Sufi festival honoring the poet Rumi.", start: "2026-12-10", end: "2026-12-17", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/b/bf/Whirlingdervishes.JPG" },
  { name: "Chichibu Night Festival", destinationName: "Saitama, Japan", description: "A famous Japanese winter festival featuring massive, ornate floats and fireworks.", start: "2026-12-02", end: "2026-12-03", category: "CULTURAL" },
  { name: "SnowGlobe Music Festival", destinationName: "South Lake Tahoe, USA", description: "An outdoor winter music festival combining skiing and electronic music.", start: "2026-12-29", end: "2026-12-31", category: "MUSIC" },
  { name: "Hogmanay", destinationName: "Edinburgh, Scotland", description: "Scotland's world-famous New Year celebration with street parties and firework displays.", start: "2026-12-30", end: "2026-12-31", category: "CULTURAL" },
  { name: "Wonderfruit", destinationName: "Pattaya, Thailand", description: "An annual gathering that explores art, music, food, and wellness in beautiful fields.", start: "2026-12-10", end: "2026-12-14", category: "MUSIC" },
  { name: "Krampusnacht", destinationName: "Salzburg, Austria", description: "A traditional European winter festival where people dress as Krampus.", start: "2026-12-05", end: "2026-12-06", category: "CULTURAL" },
  { name: "Christmas", destinationName: "Global", description: "The worldwide celebration of Christmas with lights, feasts, and gift-giving.", start: "2026-12-25", end: "2026-12-25", category: "RELIGIOUS" },
  { name: "New Year's Eve", destinationName: "Global", description: "Worldwide celebrations ringing in the new year with spectacular fireworks and parties.", start: "2026-12-31", end: "2026-12-31", category: "CULTURAL" },
  { name: "Halloween", destinationName: "Global", description: "Global spooky celebrations featuring costumes, trick-or-treating, and haunted houses.", start: "2026-10-31", end: "2026-10-31", category: "CULTURAL" },
  { name: "Durga Puja", destinationName: "Kolkata, India", description: "Grand cultural and religious festival celebrating Goddess Durga with artistic pandals, music, and traditional feasts.", start: "2026-10-17", end: "2026-10-21", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e7/%E0%A6%AC%E0%A6%BE%E0%A6%97%E0%A6%AC%E0%A6%BE%E0%A6%9C%E0%A6%BE%E0%A6%B0_%E0%A6%B8%E0%A6%BE%E0%A6%B0%E0%A7%8D%E0%A6%AC%E0%A6%9C%E0%A6%A8%E0%A7%80%E0%A6%A8_%E0%A6%A6%E0%A7%81%E0%A6%B0%E0%A7%8D%E0%A6%97%E0%A7%8B%E0%A7%8E%E0%A6%B8%E0%A6%AC_%E0%A7%A8%E0%A7%A6%E0%A7%A7%E0%A7%AE.jpg/960px-%E0%A6%AC%E0%A6%BE%E0%A6%97%E0%A6%AC%E0%A6%BE%E0%A6%9C%E0%A6%BE%E0%A6%B0_%E0%A6%B8%E0%A6%BE%E0%A6%B0%E0%A7%8D%E0%A6%AC%E0%A6%9C%E0%A6%A8%E0%A7%80%E0%A6%A8_%E0%A6%A6%E0%A7%81%E0%A6%B0%E0%A7%8D%E0%A6%97%E0%A7%8B%E0%A7%8E%E0%A6%B8%E0%A6%AC_%E0%A7%A8%E0%A7%A6%E0%A7%A7%E0%A7%AE.jpg" },
  { name: "Ganesh Chaturthi", destinationName: "Mumbai, India", description: "Vibrant ten-day Hindu celebration honoring Lord Ganesha with ornate idols, processions, and festive sweets.", start: "2026-09-14", end: "2026-09-24", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/28/Ganesh_pundal.jpg/960px-Ganesh_pundal.jpg" },
  { name: "Navratri & Garba", destinationName: "Ahmedabad, India", description: "Nine nights of energetic Garba and Dandiya Raas folk dance in colorful traditional attire.", start: "2026-10-11", end: "2026-10-19", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/3/39/Garba_%28dance%29.jpg" },
  { name: "Onam", destinationName: "Kochi, India", description: "Kerala's harvest festival famous for floral pookalam carpets, snake boat races, and the grand Onasadya feast.", start: "2026-08-25", end: "2026-08-27", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/8/87/Onapookkalam.jpg" },
  { name: "Pongal", destinationName: "Chennai, India", description: "South India's four-day harvest thanksgiving festival featuring decorated courtyards and ceremonial sweet rice.", start: "2026-01-14", end: "2026-01-17", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/0/0b/Pongal_fest.jpg" },
  { name: "Baisakhi", destinationName: "Amritsar, India", description: "Punjabi spring harvest festival marked by bhangra folk dances, fairs, and celebrations at the Golden Temple.", start: "2026-04-13", end: "2026-04-14", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/1/1c/Bhangra-dance.jpg" },
  { name: "Lohri", destinationName: "Chandigarh, India", description: "Warm winter harvest festival celebrated around bonfires with folk songs, sesame sweets, and popcorn.", start: "2026-01-13", end: "2026-01-13", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/d/dd/Lohri_bonfire.png" },
  { name: "Rath Yatra", destinationName: "Puri, India", description: "Historic chariot festival where colossal wooden chariots carry deities through cheering crowds in Puri.", start: "2026-07-16", end: "2026-07-24", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/2/20/Rath_Yatra_Puri_07-11027.jpg" },
  { name: "Rann Utsav", destinationName: "Kutch, India", description: "Cultural desert carnival on the white salt flats of Kutch featuring folk music, crafts, and moonlit nights.", start: "2026-11-01", end: "2026-12-31", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Rann_of_Kutch_-_White_Desert.jpg/960px-Rann_of_Kutch_-_White_Desert.jpg" },
  { name: "Hemis Festival", destinationName: "Leh, India", description: "Buddhist monastery festival in Ladakh renowned for masked Cham dances and traditional Tibetan music.", start: "2026-06-25", end: "2026-06-26", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ea/Hemis_Monastery_02.jpg/960px-Hemis_Monastery_02.jpg" },
  { name: "Ziro Festival of Music", destinationName: "Ziro, India", description: "Scenic outdoor indie music festival set amidst the lush rice fields and pine hills of Arunachal Pradesh.", start: "2026-09-24", end: "2026-09-27", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1e/A_cross_section_of_luch_green_valley_of_Ziro.jpg/960px-A_cross_section_of_luch_green_valley_of_Ziro.jpg" },
  { name: "Jaipur Literature Festival", destinationName: "Jaipur, India", description: "One of the world's largest free literary gatherings bringing authors, thinkers, and cultural performances to Jaipur.", start: "2026-01-15", end: "2026-01-19", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg/960px-East_facade_Hawa_Mahal_Jaipur_from_ground_level_%28July_2022%29_-_img_01.jpg" },
  { name: "Konark Dance Festival", destinationName: "Konark, India", description: "Classical Indian dance showcase held against the illuminated backdrop of the historic Konark Sun Temple.", start: "2026-12-01", end: "2026-12-05", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/Konarka_Temple.jpg/960px-Konarka_Temple.jpg" },
  { name: "Bihu Festival", destinationName: "Guwahati, India", description: "Assam's joyous spring celebration featuring Bihu folk dances, traditional drums, and community feasts.", start: "2026-04-14", end: "2026-04-20", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/4/48/Bihu-Dance-assam.jpg" },
  { name: "Mysuru Dasara", destinationName: "Mysuru, India", description: "Royal ten-day celebration culminating in the illuminated Mysore Palace and grand Jumbo Savari procession.", start: "2026-10-11", end: "2026-10-20", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/30/Mysore_Palace_Dussera_%2829633564994%29.jpg/960px-Mysore_Palace_Dussera_%2829633564994%29.jpg" },
  { name: "Eid al-Fitr", destinationName: "Global", description: "Joyous celebration marking the end of Ramadan with morning prayers, festive feasts, sweets, and family gatherings.", start: "2026-03-20", end: "2026-03-21", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/97/Eid_al_fitr_photo.jpg/960px-Eid_al_fitr_photo.jpg" },
  { name: "Eid al-Adha", destinationName: "Global", description: "Major Islamic festival centered on devotion, charity, community prayers, and shared celebratory meals.", start: "2026-05-27", end: "2026-05-30", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/98/Eid_al_adha_compilation.jpg/960px-Eid_al_adha_compilation.jpg" },
  { name: "Easter Celebrations", destinationName: "Vatican City, Italy", description: "Solemn and festive Christian celebration marked by St. Peter's Square gatherings, parades, and spring traditions.", start: "2026-04-05", end: "2026-04-06", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/54/Bg-easter-eggs.jpg/960px-Bg-easter-eggs.jpg" },
  { name: "Hanukkah", destinationName: "Jerusalem, Israel", description: "The eight-day Jewish Festival of Lights celebrated with menorah lightings, songs, and traditional dishes.", start: "2026-12-04", end: "2026-12-12", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/86/Hanukkah_%D7%97%D7%92_%D7%97%D7%A0%D7%95%D7%9B%D7%94.jpg/960px-Hanukkah_%D7%97%D7%92_%D7%97%D7%A0%D7%95%D7%9B%D7%94.jpg" },
  { name: "Vesak (Buddha Day)", destinationName: "Kandy, Sri Lanka", description: "Colorful Buddhist celebration featuring glowing paper lanterns, temple ceremonies, and illuminated street displays.", start: "2026-05-01", end: "2026-05-02", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/52/1_Wesak_Day_%28in_Thailand%29_2007.jpg/960px-1_Wesak_Day_%28in_Thailand%29_2007.jpg" },
  { name: "Loy Krathong", destinationName: "Chiang Mai, Thailand", description: "Enchanting Thai Festival of Lights where candlelit lotus floats and sky lanterns illuminate rivers and night skies.", start: "2026-11-24", end: "2026-11-26", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bd/Thai_people_setting_their_candle-lit_krathongs_in_the_Ping_river_at_night_during_Loy_Krathong_2015-10_%2822715933524%29.jpg/960px-Thai_people_setting_their_candle-lit_krathongs_in_the_Ping_river_at_night_during_Loy_Krathong_2015-10_%2822715933524%29.jpg" },
  { name: "Thaipusam", destinationName: "Kuala Lumpur, Malaysia", description: "Dramatic Hindu festival featuring colorful kavadi processions leading up the iconic Batu Caves steps.", start: "2026-02-01", end: "2026-02-01", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/f/f7/Penang_thaipusam_Kavadi_procceession.jpg" },
  { name: "Seollal (Korean New Year)", destinationName: "Seoul, South Korea", description: "Traditional Lunar New Year in Korea with ancestral rites, hanbok attire, folk games, and tteokguk soup.", start: "2026-02-17", end: "2026-02-19", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/56/Korea_2013_Seollal_11.jpg/960px-Korea_2013_Seollal_11.jpg" },
  { name: "Tet (Vietnamese New Year)", destinationName: "Hanoi, Vietnam", description: "Vietnam's biggest annual holiday welcoming spring with peach blossoms, lion dances, and family reunions.", start: "2026-02-17", end: "2026-02-21", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/34/Xuan_2016_Binh_Than%2C_duong_nguyen_hue%2C_phuong_ben_nghe%2C_Qu%E1%BA%ADn_1%2C_TPHCM%2C_Vi%E1%BB%87t_Nam_-_panoramio.jpg/960px-Xuan_2016_Binh_Than%2C_duong_nguyen_hue%2C_phuong_ben_nghe%2C_Qu%E1%BA%ADn_1%2C_TPHCM%2C_Vi%E1%BB%87t_Nam_-_panoramio.jpg" },
  { name: "Bastille Day", destinationName: "Paris, France", description: "France's national celebration featuring Champs-Elysees military parades, concerts, and Eiffel Tower fireworks.", start: "2026-07-14", end: "2026-07-14", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/en/thumb/1/16/Feu_d%27artifice_du_14_juillet_2017_depuis_le_champ_de_Mars_%C3%A0_Paris%2C_devant_la_Tour_Eiffel%2C_Bastille_day_2017_%2835118978683%29.jpg/960px-Feu_d%27artifice_du_14_juillet_2017_depuis_le_champ_de_Mars_%C3%A0_Paris%2C_devant_la_Tour_Eiffel%2C_Bastille_day_2017_%2835118978683%29.jpg" },
  { name: "San Fermin (Running of the Bulls)", destinationName: "Pamplona, Spain", description: "Iconic weeklong Spanish fiesta famous for morning bull runs, brass bands, and white-and-red street celebrations.", start: "2026-07-06", end: "2026-07-14", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ae/Sanfermines_Vaquillas_Pamplona_08.jpg/960px-Sanfermines_Vaquillas_Pamplona_08.jpg" },
  { name: "Fallas of Valencia", destinationName: "Valencia, Spain", description: "Spectacular street festival featuring towering satirical sculptures, fireworks, and a dramatic final night bonfire.", start: "2026-03-15", end: "2026-03-19", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/2/23/Natura_Mare_%282%29.jpg" },
  { name: "Cologne Carnival", destinationName: "Cologne, Germany", description: "One of Europe's liveliest street carnivals with whimsical costumes, Rose Monday parades, and folk music.", start: "2026-02-12", end: "2026-02-18", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b4/Fastnachtsumzug%2C_Rottweil%2C_S%C3%BCddeutschland.jpg/960px-Fastnachtsumzug%2C_Rottweil%2C_S%C3%BCddeutschland.jpg" },
  { name: "Trinidad and Tobago Carnival", destinationName: "Port of Spain, Trinidad & Tobago", description: "Explosive Caribbean carnival celebrating steelpan music, soca rhythms, and dazzling masquerade bands.", start: "2026-02-16", end: "2026-02-17", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/6/6d/Orange_Carnival_Masqueraders_in_Trinidad.jpg" },
  { name: "Midsummer (Midsommar)", destinationName: "Stockholm, Sweden", description: "Beloved Nordic summer solstice celebration with flower crowns, maypole dancing, and lakeside gatherings.", start: "2026-06-19", end: "2026-06-21", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/12/Mittsommerfest_in_Norwegen%2C_Insel_Tysnes_IMG_4425WI.jpg/960px-Mittsommerfest_in_Norwegen%2C_Insel_Tysnes_IMG_4425WI.jpg" },
  { name: "Up Helly Aa", destinationName: "Lerwick, Scotland", description: "Dramatic winter fire festival in Shetland featuring torchlit Viking processions and the burning of a galley ship.", start: "2026-01-27", end: "2026-01-28", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/d/df/Guisers_at_Uyeasound_Up_Helly_Aa_-_geograph.org.uk_-_1706010.jpg" },
  { name: "SXSW (South by Southwest)", destinationName: "Austin, USA", description: "Global convergence of live music showcases, independent film premieres, and interactive culture in Austin.", start: "2026-03-12", end: "2026-03-21", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/66/SXSW_Center_%2854987238776%29.jpg/960px-SXSW_Center_%2854987238776%29.jpg" },
  { name: "Primavera Sound", destinationName: "Barcelona, Spain", description: "Premier European seaside music festival hosting diverse indie, electronic, and global headliners in Barcelona.", start: "2026-06-03", end: "2026-06-07", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/72/Primavera_Sound_main_stages_area_2.jpg/960px-Primavera_Sound_main_stages_area_2.jpg" },
  { name: "Bonnaroo Music Festival", destinationName: "Manchester, USA", description: "Four-day Tennessee camping and music festival celebrating rock, hip-hop, electronic, and community spirit.", start: "2026-06-11", end: "2026-06-14", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/en/2/2d/BonnarooDay.JPG" },
  { name: "Salzburg Festival", destinationName: "Salzburg, Austria", description: "World-renowned summer celebration of opera, classical concerts, and theatre in Mozart's birthplace.", start: "2026-07-18", end: "2026-08-30", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/Salzburg_%2848489551981%29.jpg/960px-Salzburg_%2848489551981%29.jpg" },
  { name: "Sanja Matsuri", destinationName: "Tokyo, Japan", description: "One of Tokyo's three great Shinto festivals with lively mikoshi portable shrine parades in Asakusa.", start: "2026-05-15", end: "2026-05-17", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/35/View_of_mikoshi_from_sensoji_Sanja_Matsuri_2006-3.jpg/960px-View_of_mikoshi_from_sensoji_Sanja_Matsuri_2006-3.jpg" },
  { name: "Venice Biennale", destinationName: "Venice, Italy", description: "Prestigious international exhibition of contemporary art and national pavilions set across historic Venice.", start: "2026-05-09", end: "2026-11-22", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/La_Biennale_di_Venezia_2019.jpg/960px-La_Biennale_di_Venezia_2019.jpg" },
  { name: "Tapati Rapa Nui", destinationName: "Easter Island, Chile", description: "Vibrant Polynesian cultural festival celebrating Rapa Nui heritage through music, dance, body art, and traditional sports.", start: "2026-02-01", end: "2026-02-14", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/5/50/AhuTongariki.JPG" },
  { name: "Taste of London", destinationName: "London, UK", description: "Open-air culinary showcase in Regent's Park featuring top London chefs, tasting plates, and artisan drinks.", start: "2026-06-17", end: "2026-06-21", category: "FOOD", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2d/London_2018_March_IMG_0663.jpg/960px-London_2018_March_IMG_0663.jpg" },
  { name: "Dubai Food Festival", destinationName: "Dubai, UAE", description: "Citywide gastronomic celebration highlighting Emirati heritage, beach canteens, and Michelin-starred dining.", start: "2026-04-24", end: "2026-05-10", category: "FOOD", image: "https://upload.wikimedia.org/wikipedia/commons/a/ae/Luqaimat.jpg" },
  { name: "Singapore Food Festival", destinationName: "Singapore, Singapore", description: "Celebration of Singapore's multicultural culinary heritage from UNESCO-recognized hawker stalls to modern dining.", start: "2026-07-10", end: "2026-07-26", category: "FOOD", image: "https://upload.wikimedia.org/wikipedia/commons/2/2d/Smith_Street_2.JPG" },
  { name: "Dragon Boat Festival", destinationName: "Hong Kong, China", description: "Traditional Chinese holiday featuring thrilling dragon boat races, festive drums, and sticky rice zongzi dumplings.", start: "2026-06-19", end: "2026-06-19", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/6/6a/Qing_Dynasty_Dragon_Boat_Festival.jpg" },
  { name: "Mid-Autumn Festival", destinationName: "Hong Kong, China", description: "Harvest moon celebration marked by glowing paper lanterns, fire dragon dances, and traditional mooncakes.", start: "2026-09-25", end: "2026-09-25", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d5/Mid-Autumn_Festival-beijing.jpg/960px-Mid-Autumn_Festival-beijing.jpg" },
  { name: "Nowruz (Persian New Year)", destinationName: "Shiraz, Iran", description: "UNESCO-recognised vernal equinox New Year celebrating spring renewal, Haft-sin tables, and family feasts.", start: "2026-03-20", end: "2026-04-01", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/Haft-sin%2C_Nowruz%2C_Still-life-3205068.jpg/960px-Haft-sin%2C_Nowruz%2C_Still-life-3205068.jpg" },
  { name: "Nyepi (Day of Silence)", destinationName: "Bali, Indonesia", description: "Sacred Balinese New Year preceded by towering Ogoh-Ogoh parades and followed by a peaceful island-wide day of silence.", start: "2026-03-19", end: "2026-03-20", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/97/Sanur_Beach.JPG/960px-Sanur_Beach.JPG" },
  { name: "Kandy Esala Perahera", destinationName: "Kandy, Sri Lanka", description: "Historic Sri Lankan Buddhist pageant featuring caparisoned elephants, Kandyan dancers, and torchbearers.", start: "2026-08-15", end: "2026-08-25", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Perahara2.jpg/960px-Perahara2.jpg" },
  { name: "Aomori Nebuta Matsuri", destinationName: "Aomori, Japan", description: "Spectacular summer fire festival showcasing giant illuminated warrior lantern floats and rhythmic taiko drums.", start: "2026-08-02", end: "2026-08-07", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/01/Aomori_Nebuta_Festival_Float_August_2006.jpg/960px-Aomori_Nebuta_Festival_Float_August_2006.jpg" },
  { name: "Awa Odori", destinationName: "Tokushima, Japan", description: "Japan's largest traditional street dance festival with thousands of costumed dancers and lively shamisen music.", start: "2026-08-12", end: "2026-08-15", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bc/Awa_Odori_Tokushima_Aug2009.jpg/960px-Awa_Odori_Tokushima_Aug2009.jpg" },
  { name: "Obon Festival", destinationName: "Kyoto, Japan", description: "Traditional Japanese Buddhist observance honoring ancestors with folk dances and floating lanterns.", start: "2026-08-13", end: "2026-08-16", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/f/f1/Osurasma%2C_or_praying_a_soul_out_of_purgatory-J._M._W._Silver.jpg" },
  { name: "Yi Peng Lantern Festival", destinationName: "Chiang Mai, Thailand", description: "Breathtaking Northern Thai celebration where thousands of glowing paper lanterns drift into the night sky.", start: "2026-11-24", end: "2026-11-25", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/04/LK_03_loy_krathong_yi_peng_san_sai.jpg/960px-LK_03_loy_krathong_yi_peng_san_sai.jpg" },
  { name: "Sinulog Festival", destinationName: "Cebu, Philippines", description: "Grand Filipino cultural and religious street carnival famed for colorful costumes and synchronized street dancing.", start: "2026-01-18", end: "2026-01-18", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/Viva_for_Ni%C3%B1o.jpg/960px-Viva_for_Ni%C3%B1o.jpg" },
  { name: "Maha Shivaratri", destinationName: "Varanasi, India", description: "Sacred Hindu night festival honoring Lord Shiva with all-night temple vigils, chants, and riverfront rituals.", start: "2026-02-15", end: "2026-02-16", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/09/02_Mahashivratree_festival.JPG/960px-02_Mahashivratree_festival.JPG" },
  { name: "Khajuraho Dance Festival", destinationName: "Khajuraho, India", description: "Renowned weeklong classical Indian dance showcase staged against the illuminated UNESCO temples of Khajuraho.", start: "2026-02-20", end: "2026-02-26", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e7/1_Khajuraho.jpg/960px-1_Khajuraho.jpg" },
  { name: "Naadam Festival", destinationName: "Ulaanbaatar, Mongolia", description: "Mongolia's historic UNESCO-listed midsummer festival featuring wrestling, cross-country horse racing, and archery.", start: "2026-07-11", end: "2026-07-15", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d9/Naadam_Festival_2024_Opening_Ceremony.jpg/960px-Naadam_Festival_2024_Opening_Ceremony.jpg" },
  { name: "King's Day (Koningsdag)", destinationName: "Amsterdam, Netherlands", description: "Nationwide Dutch celebration turning Amsterdam's canals and streets into a sea of orange with boats and music.", start: "2026-04-27", end: "2026-04-27", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/4/43/Amsterdam%27s_Canals.jpg" },
  { name: "Fete des Lumieres (Festival of Lights)", destinationName: "Lyon, France", description: "Famous four-night light art festival illuminating Lyon's historic monuments and squares for millions of visitors.", start: "2026-12-05", end: "2026-12-08", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/37/F%C3%AAte_des_Lumi%C3%A8res_%28Lyon%2C_2024%2C_place_Bellecour%29.jpg/960px-F%C3%AAte_des_Lumi%C3%A8res_%28Lyon%2C_2024%2C_place_Bellecour%29.jpg" },
  { name: "Nice Carnival", destinationName: "Nice, France", description: "One of the world's oldest winter carnivals featuring giant papier-mache floats and Mediterranean flower battles.", start: "2026-02-11", end: "2026-03-01", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Floats_at_the_2010_Nice_carnaval.JPG/960px-Floats_at_the_2010_Nice_carnaval.JPG" },
  { name: "Berlinale (Berlin Film Festival)", destinationName: "Berlin, Germany", description: "One of Europe's premier international film festivals showcasing world cinema and Golden Bear awards.", start: "2026-02-12", end: "2026-02-22", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9c/Berlin_-_Potsdamer_Platz_-_2016.jpg/960px-Berlin_-_Potsdamer_Platz_-_2016.jpg" },
  { name: "Venice International Film Festival", destinationName: "Venice, Italy", description: "The world's oldest film festival hosted on Venice's Lido, celebrated for red-carpet premieres and cinema history.", start: "2026-09-02", end: "2026-09-12", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/8/8c/Festival_di_Venezia_2018.jpg" },
  { name: "TIFF (Toronto International Film Festival)", destinationName: "Toronto, Canada", description: "Massive publicly attended global film festival turning downtown Toronto into a premier cinema hub.", start: "2026-09-10", end: "2026-09-20", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/dc/Shiny_buildings_in_Toronto.jpg/960px-Shiny_buildings_in_Toronto.jpg" },
  { name: "Palio di Siena", destinationName: "Siena, Italy", description: "Centuries-old medieval bareback horse race held twice every summer in Siena's historic Piazza del Campo.", start: "2026-07-02", end: "2026-08-16", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/f/f1/Palio_di_Siena_2008_%282%29.jpg" },
  { name: "Ivrea Battle of the Oranges", destinationName: "Ivrea, Italy", description: "Italy's famed historic carnival culminating in a dramatic citywide orange-throwing spectacle.", start: "2026-02-14", end: "2026-02-17", category: "FOOD", image: "https://upload.wikimedia.org/wikipedia/commons/d/d3/Ivrea_carnevale.jpg" },
  { name: "Alba White Truffle Fair", destinationName: "Alba, Italy", description: "Renowned autumn gastronomic fair celebrating rare Piedmont white truffles, tastings, and fine regional wines.", start: "2026-10-10", end: "2026-12-06", category: "FOOD", image: "https://upload.wikimedia.org/wikipedia/commons/c/c9/Truffle_washed_and_cut.jpg" },
  { name: "Semana Santa in Seville", destinationName: "Seville, Spain", description: "Solemn and ornate Holy Week processions winding through Seville's historic streets by candlelight.", start: "2026-03-29", end: "2026-04-05", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e9/SemanaSantaSevillaLaLanzada.jpeg/960px-SemanaSantaSevillaLaLanzada.jpeg" },
  { name: "Feria de Abril", destinationName: "Seville, Spain", description: "Joyous weeklong Andalusian spring fair filled with flamenco dancing, horse carriages, and festive casetas.", start: "2026-04-21", end: "2026-04-26", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8b/19495423168_c324d53029_o_feria_abril_2013.jpg/960px-19495423168_c324d53029_o_feria_abril_2013.jpg" },
  { name: "Binche Carnival", destinationName: "Binche, Belgium", description: "UNESCO Masterpiece of Oral and Intangible Heritage featuring the famous costumed Gilles tossing oranges.", start: "2026-02-15", end: "2026-02-17", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/71/Binche_-_Les_Gilles.jpg/960px-Binche_-_Les_Gilles.jpg" },
  { name: "Busojaras", destinationName: "Mohacs, Hungary", description: "UNESCO-listed six-day winter-ending carnival where masked Buso figures parade with wooden noisemakers.", start: "2026-02-12", end: "2026-02-17", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/Busojaras-Buso_and_Son.jpg/960px-Busojaras-Buso_and_Son.jpg" },
  { name: "Wacken Open Air", destinationName: "Wacken, Germany", description: "The world's largest heavy metal music festival drawing tens of thousands of fans to northern Germany.", start: "2026-07-29", end: "2026-08-01", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8c/Nightwish_-_Wacken_Open_Air_2018-3919.jpg/960px-Nightwish_-_Wacken_Open_Air_2018-3919.jpg" },
  { name: "Reading and Leeds Festivals", destinationName: "Reading, UK", description: "Iconic twin-site British summer rock and indie music festival held every August bank holiday.", start: "2026-08-27", end: "2026-08-30", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/54/Leeds_Festival_2012.jpg/960px-Leeds_Festival_2012.jpg" },
  { name: "Exit Festival", destinationName: "Novi Sad, Serbia", description: "Award-winning European music festival hosted inside the historic Petrovaradin Fortress above the Danube.", start: "2026-07-09", end: "2026-07-12", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4e/Mind_Against%2C_Dance_Arena%2C_2023.jpg/960px-Mind_Against%2C_Dance_Arena%2C_2023.jpg" },
  { name: "Iceland Airwaves", destinationName: "Reykjavik, Iceland", description: "Renowned autumn music showcase filling Reykjavik venues with Nordic and international indie acts.", start: "2026-11-05", end: "2026-11-07", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/7/7d/Jakob%C3%ADnar%C3%ADna_at_Iceland_Airwaves_%2706.jpg" },
  { name: "Galway International Oyster Festival", destinationName: "Galway, Ireland", description: "Europe's longest-running oyster festival featuring shucking championships, seafood trails, and live Irish music.", start: "2026-09-25", end: "2026-09-27", category: "FOOD", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/Preparing_Galway_native_oysters.jpg/960px-Preparing_Galway_native_oysters.jpg" },
  { name: "Timkat", destinationName: "Gondar, Ethiopia", description: "UNESCO-listed Ethiopian Orthodox Epiphany celebration featuring ceremonial processions and sacred water blessings.", start: "2026-01-19", end: "2026-01-20", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/d/de/Gondar_Fasiladas_Bath_Timket.jpg" },
  { name: "Fes Festival of World Sacred Music", destinationName: "Fes, Morocco", description: "Celebrated gathering of global spiritual musicians performing in Fes's historic courtyards and palaces.", start: "2026-05-15", end: "2026-05-23", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0d/Bab_Bou_Jeloud_Frame_Minaret_Fes_Nov25_A7CR_09127-8_HDR3.jpg/960px-Bab_Bou_Jeloud_Frame_Minaret_Fes_Nov25_A7CR_09127-8_HDR3.jpg" },
  { name: "Mawazine", destinationName: "Rabat, Morocco", description: "One of the world's largest music festivals by attendance, showcasing African, Arab, and global stars.", start: "2026-06-19", end: "2026-06-27", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7d/%22Eine_beeindruckende_Festung%22._09.jpg/960px-%22Eine_beeindruckende_Festung%22._09.jpg" },
  { name: "Cape Town International Jazz Festival", destinationName: "Cape Town, South Africa", description: "Africa's grandest gathering of jazz, soul, and world-music legends held annually in Cape Town.", start: "2026-03-27", end: "2026-03-28", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/Cape_Town_International_Jazz_Festival.jpg/960px-Cape_Town_International_Jazz_Festival.jpg" },
  { name: "Kaapse Klopse (Cape Town Minstrel Carnival)", destinationName: "Cape Town, South Africa", description: "Vibrant New Year minstrel street parade featuring satin-clad troupes, brass bands, and banjo rhythms.", start: "2026-01-02", end: "2026-01-02", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/Cape_Minstrel_at_Cape_Town_Minstrel_Carnival_%282017%29.jpg/960px-Cape_Minstrel_at_Cape_Town_Minstrel_Carnival_%282017%29.jpg" },
  { name: "Durbar Festival", destinationName: "Kano, Nigeria", description: "Spectacular centuries-old royal procession in northern Nigeria featuring adorned horsemen and ceremonial drums.", start: "2026-03-21", end: "2026-03-22", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/d/d7/Durbar.jpg" },
  { name: "Barranquilla Carnival", destinationName: "Barranquilla, Colombia", description: "UNESCO-recognised Caribbean street carnival and the second-largest carnival celebration in the world.", start: "2026-02-14", end: "2026-02-17", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cf/Antigua_Aduana_de_Barranquilla.jpg/960px-Antigua_Aduana_de_Barranquilla.jpg" },
  { name: "Oruro Carnival", destinationName: "Oruro, Bolivia", description: "UNESCO Masterpiece showcasing dramatic Andean folk dances, Diablada devil masks, and brass bands.", start: "2026-02-14", end: "2026-02-17", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/46/Carnaval_de_Oruro_dia_I_%2860%29.JPG/960px-Carnaval_de_Oruro_dia_I_%2860%29.JPG" },
  { name: "Guelaguetza", destinationName: "Oaxaca, Mexico", description: "Vibrant indigenous cultural festival showcasing traditional dances, music, and textiles from Oaxaca's regions.", start: "2026-07-20", end: "2026-07-27", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4b/Guelaguetza_Festival_2019_%2849747768726%29.jpg/960px-Guelaguetza_Festival_2019_%2849747768726%29.jpg" },
  { name: "Rock in Rio", destinationName: "Rio de Janeiro, Brazil", description: "Iconic Brazilian mega-festival bringing the world's biggest rock and pop headliners to Rio's City of Rock.", start: "2026-09-04", end: "2026-09-13", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b4/Rock_in_Rio_-_Madrid_2012.jpg/960px-Rock_in_Rio_-_Madrid_2012.jpg" },
  { name: "Mendoza Wine Harvest (Vendimia)", destinationName: "Mendoza, Argentina", description: "Celebrated grape harvest festival in the Andes featuring parades, folk performances, and Malbec tastings.", start: "2026-03-06", end: "2026-03-09", category: "FOOD", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/af/Reina_de_La_Paz_%282348694105%29.jpg/960px-Reina_de_La_Paz_%282348694105%29.jpg" },
  { name: "Vina del Mar International Song Festival", destinationName: "Vina del Mar, Chile", description: "Latin America's oldest and largest televised music festival hosted along Chile's Pacific coast.", start: "2026-02-22", end: "2026-02-27", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Escenario_de_Vi%C3%B1a_2019_%2820190224%29.jpg/960px-Escenario_de_Vi%C3%B1a_2019_%2820190224%29.jpg" },
  { name: "Montreal International Jazz Festival", destinationName: "Montreal, Canada", description: "Guinness World Record largest jazz festival filling downtown Montreal with hundreds of indoor and outdoor concerts.", start: "2026-06-25", end: "2026-07-04", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/d/dc/Festival_International_de_Jazz_de_Montr%C3%A9al_2.jpg" },
  { name: "Quebec Winter Carnival", destinationName: "Quebec City, Canada", description: "One of the world's largest winter carnivals featuring ice palaces, night parades, and canoe races.", start: "2026-02-06", end: "2026-02-15", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8d/Ch%C3%A2teau_Frontenac_02.jpg/960px-Ch%C3%A2teau_Frontenac_02.jpg" },
  { name: "New Orleans Jazz & Heritage Festival", destinationName: "New Orleans, USA", description: "Legendary ten-day celebration of jazz, blues, gospel, and Louisiana culinary heritage.", start: "2026-04-23", end: "2026-05-03", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/2/20/PreservationHall_2008.jpg" },
  { name: "Austin City Limits", destinationName: "Austin, USA", description: "Major two-weekend music festival held in Austin's Zilker Park featuring diverse global bands.", start: "2026-10-02", end: "2026-10-11", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/Austin_City_Limits_Music_Festival_2012.jpg/960px-Austin_City_Limits_Music_Festival_2012.jpg" },
  { name: "Macy's Thanksgiving Day Parade", destinationName: "New York, USA", description: "World-famous Manhattan parade featuring giant character balloons, marching bands, and holiday floats.", start: "2026-11-26", end: "2026-11-26", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Macy%27s_Thanksgiving_Parade%2C_New_York_City%2C_2005_15.jpg/960px-Macy%27s_Thanksgiving_Parade%2C_New_York_City%2C_2005_15.jpg" },
  { name: "National Cherry Blossom Festival", destinationName: "Washington, D.C., USA", description: "Springtime celebration honoring the bloom of Tidal Basin cherry trees with parades and Japanese cultural events.", start: "2026-03-20", end: "2026-04-12", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0d/Jefferson_Memorial_Cherry_Blossoms_Tidal_Basin_Washington_DC.jpg/960px-Jefferson_Memorial_Cherry_Blossoms_Tidal_Basin_Washington_DC.jpg" },
  { name: "Pasifika Festival", destinationName: "Auckland, New Zealand", description: "World's largest celebration of Pacific Island cultures featuring Polynesian villages, music, and traditional food.", start: "2026-03-14", end: "2026-03-15", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b5/Cook_Islands_Village_at_Pasifika_Festival%2C_2016._%28PASF-D-2016-115%29.jpg/960px-Cook_Islands_Village_at_Pasifika_Festival%2C_2016._%28PASF-D-2016-115%29.jpg" },
  { name: "Surajkund International Crafts Mela", destinationName: "Faridabad, India", description: "World's largest annual crafts fair showcasing traditional handlooms, pottery, folk dances, and regional cuisine.", start: "2026-02-01", end: "2026-02-15", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ef/Suraj_Kund.jpg/960px-Suraj_Kund.jpg" },
  { name: "Dev Deepawali", destinationName: "Varanasi, India", description: "Spectacular festival of lights where over a million earthen lamps illuminate Varanasi's sacred Ganga ghats.", start: "2026-11-24", end: "2026-11-24", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/e/ee/Kartiki_Punam.JPG" },
  { name: "Chhath Puja", destinationName: "Patna, India", description: "Ancient Hindu festival dedicated to the Sun God featuring sunrise and sunset riverfront offerings.", start: "2026-11-15", end: "2026-11-18", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/JanakpurChhathParvaFestival.jpg/960px-JanakpurChhathParvaFestival.jpg" },
  { name: "Guru Nanak Gurpurab", destinationName: "Amritsar, India", description: "Sacred Sikh celebration marking Guru Nanak's birth with illuminated gurdwaras, hymns, and community langar.", start: "2026-11-24", end: "2026-11-24", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c2/Akal_Takht_illuminated%2C_in_Harmandir_Sahib_complex%2C_Amritsar.jpg/960px-Akal_Takht_illuminated%2C_in_Harmandir_Sahib_complex%2C_Amritsar.jpg" },
  { name: "Kala Ghoda Arts Festival", destinationName: "Mumbai, India", description: "India's premier street arts festival celebrating visual art installations, theatre, music, and heritage walks.", start: "2026-02-07", end: "2026-02-15", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/4/43/Kala_ghoda_2007_entrance.jpg" },
  { name: "Takayama Matsuri", destinationName: "Takayama, Japan", description: "One of Japan's three most celebrated festivals featuring exquisitely carved wooden yatai floats.", start: "2026-04-14", end: "2026-04-15", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/67/Kagura_Tai_Float.jpg/960px-Kagura_Tai_Float.jpg" },
  { name: "Seoul Lantern Festival", destinationName: "Seoul, South Korea", description: "Autumn night festival illuminating central Seoul with hundreds of glowing traditional hanji paper lanterns.", start: "2026-11-06", end: "2026-11-22", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/14/%EB%B9%9B%EC%B4%88%EB%A1%B1%2C%EB%A7%88%EC%BC%93_%EC%A0%84%EA%B2%BD-1.jpg/960px-%EB%B9%9B%EC%B4%88%EB%A1%B1%2C%EB%A7%88%EC%BC%93_%EC%A0%84%EA%B2%BD-1.jpg" },
  { name: "Bali Arts Festival", destinationName: "Denpasar, Indonesia", description: "Monthlong showcase of Balinese classical dance, gamelan music, shadow puppetry, and traditional crafts.", start: "2026-06-13", end: "2026-07-11", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Legong_Kraton_Farewell.jpg/960px-Legong_Kraton_Farewell.jpg" },
  { name: "Jerash Festival of Culture and Arts", destinationName: "Jerash, Jordan", description: "Renowned Middle Eastern arts and music festival staged amidst the ancient Roman ruins of Jerash.", start: "2026-07-22", end: "2026-08-01", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f5/Jerash_Festival_2018_15.jpg/960px-Jerash_Festival_2018_15.jpg" },
  { name: "Dubai Shopping Festival", destinationName: "Dubai, UAE", description: "Citywide winter celebration combining night markets, drone light shows, fireworks, and live concerts.", start: "2026-12-05", end: "2027-01-12", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3c/Coca-Cola_Arena_during_the_Dubai_Shopping_Festival_Closing_Celebrations.jpg/960px-Coca-Cola_Arena_during_the_Dubai_Shopping_Festival_Closing_Celebrations.jpg" },
  { name: "Fete de la Musique", destinationName: "Paris, France", description: "Worldwide summer solstice celebration of live free music on streets, parks, and public squares.", start: "2026-06-21", end: "2026-06-21", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5d/Brest_Fete_de_la_Musique_2015_6.JPG/960px-Brest_Fete_de_la_Musique_2015_6.JPG" },
  { name: "Sonar Festival", destinationName: "Barcelona, Spain", description: "Pioneering Barcelona festival of electronic music, multimedia art, and digital creativity.", start: "2026-06-18", end: "2026-06-20", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/S%C3%B3nar_by_Day_2016.jpg/960px-S%C3%B3nar_by_Day_2016.jpg" },
  { name: "San Sebastian International Film Festival", destinationName: "San Sebastian, Spain", description: "Spain's premier international cinema festival hosted on the scenic Basque coast.", start: "2026-09-18", end: "2026-09-26", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/57/FestivalSS.jpg/960px-FestivalSS.jpg" },
  { name: "Amsterdam Light Festival", destinationName: "Amsterdam, Netherlands", description: "Winter exhibition illuminating Amsterdam's historic canals with glowing contemporary light sculptures.", start: "2026-11-26", end: "2027-01-17", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ea/Keizersgracht_Jul_2019.jpg/960px-Keizersgracht_Jul_2019.jpg" },
  { name: "Saint Lucia's Day", destinationName: "Stockholm, Sweden", description: "Beloved Nordic winter festival of light marked by candlelit processions, choral songs, and saffron buns.", start: "2026-12-13", end: "2026-12-13", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/0/04/Lucia-13.12.06.jpg" },
  { name: "Meskel Festival", destinationName: "Addis Ababa, Ethiopia", description: "UNESCO-recognised Ethiopian Orthodox celebration featuring towering Demera bonfires and vibrant processions.", start: "2026-09-27", end: "2026-09-28", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9b/Meskel_Celebration.jpg/960px-Meskel_Celebration.jpg" },
  { name: "AfroFuture", destinationName: "Accra, Ghana", description: "West Africa's flagship cultural and Afrobeats music festival celebrating African art, fashion, and diaspora talent.", start: "2026-12-28", end: "2026-12-29", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0a/Acca.jpg/960px-Acca.jpg" },
  { name: "Lake of Stars Festival", destinationName: "Mangochi, Malawi", description: "Celebrated Southern African music and arts festival staged on the palm-fringed shores of Lake Malawi.", start: "2026-09-25", end: "2026-09-27", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/7/7c/Lake_of_Stars_festival_main_stage_at_night.JPG" },
  { name: "WOMADelaide", destinationName: "Adelaide, Australia", description: "Iconic four-day open-air world music, arts, and dance festival held in Adelaide's Botanic Park.", start: "2026-03-06", end: "2026-03-09", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/Botanic_Park.JPG/960px-Botanic_Park.JPG" },
  { name: "Woodford Folk Festival", destinationName: "Woodford, Australia", description: "One of Australia's largest cultural gatherings featuring folk concerts, street theatre, and fire events.", start: "2026-12-27", end: "2027-01-01", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/44/Woodford_Folk_Festival_2023-2024_05.jpg/960px-Woodford_Folk_Festival_2023-2024_05.jpg" },
  { name: "Carnaval de Mazatlan", destinationName: "Mazatlan, Mexico", description: "One of Mexico's grandest coastal carnivals featuring Pacific boardwalk parades, fireworks, and banda music.", start: "2026-02-12", end: "2026-02-17", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/97/Mazatl%C3%A1nCollage.png/960px-Mazatl%C3%A1nCollage.png" },
  { name: "Stagecoach Festival", destinationName: "Indio, USA", description: "North America's premier outdoor country music festival hosted in the Coachella Valley.", start: "2026-04-24", end: "2026-04-26", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Stagecoach_2011_entrance.jpg/960px-Stagecoach_2011_entrance.jpg" },
  { name: "Jaisalmer Desert Festival", destinationName: "Jaisalmer, India", description: "Three-day Thar Desert carnival featuring camel races, Kalbeliya folk dances, and golden sandstone backdrops.", start: "2026-02-01", end: "2026-02-03", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/46/Jaisalmer_Fort.jpg/960px-Jaisalmer_Fort.jpg" },
  { name: "Mewar Festival", destinationName: "Udaipur, India", description: "Vibrant spring welcome in Udaipur highlighted by Gangaur boat processions across Lake Pichola.", start: "2026-03-21", end: "2026-03-23", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6f/Evening_view%2C_City_Palace%2C_Udaipur.jpg/960px-Evening_view%2C_City_Palace%2C_Udaipur.jpg" },
  { name: "Thrissur Pooram", destinationName: "Thrissur, India", description: "Kerala's grandest temple pageant famed for caparisoned elephants, Kudamattom umbrella exchanges, and chenda drums.", start: "2026-04-28", end: "2026-04-29", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9b/Kudamatom_at_thrissur_pooram_2013_7618.JPG/960px-Kudamatom_at_thrissur_pooram_2013_7618.JPG" },
  { name: "Bathukamma", destinationName: "Hyderabad, India", description: "Telangana's iconic floral festival where women craft vibrant concentric flower stacks and dance in circles.", start: "2026-10-10", end: "2026-10-18", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/f/fb/%E0%B0%AC%E0%B0%A4%E0%B1%81%E0%B0%95%E0%B0%AE%E0%B1%8D%E0%B0%AE.jpg" },
  { name: "Goa Carnival", destinationName: "Panaji, India", description: "Four-day Konkan street carnival in Goa packed with colorful parade floats, brass music, and King Momo festivities.", start: "2026-02-14", end: "2026-02-17", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/en/1/1f/Goa_Carnaval.jpg" },
  { name: "Shigmo Festival", destinationName: "Goa, India", description: "Goa's traditional spring folk festival celebrating local heritage with Romtamel parades and vibrant street floats.", start: "2026-03-04", end: "2026-03-18", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/84/A_boy_with_aarat.jpg/960px-A_boy_with_aarat.jpg" },
  { name: "Kullu Dussehra", destinationName: "Kullu, India", description: "Weeklong Himalayan festival drawing hundreds of valley deities in ornate palanquins to Kullu's Dhalpur ground.", start: "2026-10-20", end: "2026-10-26", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7a/Raghunath_Ji_and_Mata_Sita.jpg/960px-Raghunath_Ji_and_Mata_Sita.jpg" },
  { name: "International Yoga Festival", destinationName: "Rishikesh, India", description: "Global wellness and meditation gathering along the sacred Ganga banks in Rishikesh.", start: "2026-03-08", end: "2026-03-14", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/74/Trayambakeshwar_Temple_VK.jpg/960px-Trayambakeshwar_Temple_VK.jpg" },
  { name: "Hampi Utsav", destinationName: "Hampi, India", description: "Cultural extravaganza celebrating Vijayanagara heritage with classical music and dance amidst Hampi's ruins.", start: "2026-11-03", end: "2026-11-05", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/dd/Wide_angle_of_Galigopuram_of_Virupaksha_Temple%2C_Hampi_%2804%29_%28cropped%29.jpg/960px-Wide_angle_of_Galigopuram_of_Virupaksha_Temple%2C_Hampi_%2804%29_%28cropped%29.jpg" },
  { name: "Sangai Festival", destinationName: "Imphal, India", description: "Manipur's annual cultural festival showcasing indigenous martial arts, handlooms, and Loktak folk traditions.", start: "2026-11-21", end: "2026-11-30", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/99/Sangai_Deer_Replica_in_Manipur.jpg/960px-Sangai_Deer_Replica_in_Manipur.jpg" },
  { name: "Wangala Festival", destinationName: "Tura, India", description: "Meghalaya's famed Hundred Drums post-harvest festival celebrated by the Garo community.", start: "2026-11-12", end: "2026-11-14", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/c/c1/Wangala_drummer_of_garo_tribe.jpg" },
  { name: "Chuseok", destinationName: "Seoul, South Korea", description: "Korea's major autumn harvest holiday marked by ancestral rites, songpyeon rice cakes, and family reunions.", start: "2026-09-24", end: "2026-09-26", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Korean_ancestor_veneration-Jesa-01.jpg/960px-Korean_ancestor_veneration-Jesa-01.jpg" },
  { name: "Phi Ta Khon (Ghost Festival)", destinationName: "Dan Sai, Thailand", description: "Playful Thai folk festival where villagers wear colorful carved wooden spirit masks and parade with bells.", start: "2026-06-26", end: "2026-06-28", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/en/5/5c/Ghosts.PeeTaKhon2.jpg" },
  { name: "Fete du Citron (Lemon Festival)", destinationName: "Menton, France", description: "Whimsical French Riviera carnival featuring towering sculptures constructed entirely from citrus fruit.", start: "2026-02-14", end: "2026-03-01", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/2/26/Menton_february_13.jpg" },
  { name: "Festival of the Virgen de la Candelaria", destinationName: "Puno, Peru", description: "UNESCO-listed Andean celebration uniting tens of thousands of dancers and musicians on Lake Titicaca.", start: "2026-02-02", end: "2026-02-15", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b6/Puno_cityscape.jpg/960px-Puno_cityscape.jpg" },
  { name: "Kishiwada Danjiri Matsuri", destinationName: "Kishiwada, Japan", description: "Adrenaline-filled Japanese harvest festival famous for teams pulling heavy carved floats at sprint speed.", start: "2026-09-19", end: "2026-09-20", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/10/Kishiwada-Danjiri-Matsuri_Osaka_Japan.jpg/960px-Kishiwada-Danjiri-Matsuri_Osaka_Japan.jpg" },
  { name: "Yanshui Beehive Fireworks Festival", destinationName: "Tainan, Taiwan", description: "Thrilling Lantern Festival tradition featuring roaring towers of bottle rockets lit in historic Yanshui.", start: "2026-03-03", end: "2026-03-03", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/f/f8/2003_Yanshui_Beehive_Fireworks_Festival.jpg" },
  { name: "Pahiyas Festival", destinationName: "Lucban, Philippines", description: "Vibrant Quezon harvest fiesta where homes are adorned with rainbow-colored rice wafers called kiping.", start: "2026-05-15", end: "2026-05-15", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Lucban_Poblacion_Quezon_Avenue_top_view_%28Lucban%2C_Quezon%3B_05-15-2023%29.jpg/960px-Lucban_Poblacion_Quezon_Avenue_top_view_%28Lucban%2C_Quezon%3B_05-15-2023%29.jpg" },
  { name: "Bun Bang Fai (Rocket Festival)", destinationName: "Yasothon, Thailand", description: "Traditional northeastern Thai rainmaking festival launching giant hand-crafted bamboo rockets into the sky.", start: "2026-05-08", end: "2026-05-10", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/2013_Yasothon_Rocket_Festival_05.jpg/960px-2013_Yasothon_Rocket_Festival_05.jpg" },
  { name: "Carnival of Santa Cruz de Tenerife", destinationName: "Santa Cruz de Tenerife, Spain", description: "Europe's largest street carnival celebrated across Tenerife with elaborate gala costumes and samba rhythms.", start: "2026-02-11", end: "2026-02-22", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/1/1c/Reina_carnaval.jpg" },
  { name: "Basel Fasnacht", destinationName: "Basel, Switzerland", description: "UNESCO-listed 72-hour Swiss carnival opening at 4 AM with glowing hand-painted lanterns and piccolo parades.", start: "2026-02-23", end: "2026-02-25", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9f/Five_Gugge_at_Fasnacht_Basel_2024_on_Mittlere_Br%C3%BCcke_03.jpg/960px-Five_Gugge_at_Fasnacht_Basel_2024_on_Mittlere_Br%C3%BCcke_03.jpg" },
  { name: "Kirkpinar Oil Wrestling Festival", destinationName: "Edirne, Turkey", description: "UNESCO-recognised traditional Turkish oil wrestling tournament running continuously since 1346.", start: "2026-07-03", end: "2026-07-05", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/70/Yagli_gures1.jpg/960px-Yagli_gures1.jpg" },
  { name: "Cannstatter Volksfest", destinationName: "Stuttgart, Germany", description: "Germany's second-largest folk, harvest, and beer festival held along the Neckar river in Stuttgart.", start: "2026-09-25", end: "2026-10-11", category: "FOOD", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c4/Cannstatter_Volksfest2012_Panorama3.jpg/960px-Cannstatter_Volksfest2012_Panorama3.jpg" },
  { name: "Gerewol Festival", destinationName: "Abeche, Chad", description: "Annual Wodaabe nomadic gathering famous for intricate face paint, beadwork, and traditional Yaake dances.", start: "2026-09-18", end: "2026-09-24", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/60/1997_275-15_young_Wodaabe_women.jpg/960px-1997_275-15_young_Wodaabe_women.jpg" },
  { name: "Argungu Fishing Festival", destinationName: "Argungu, Nigeria", description: "UNESCO-listed cultural tournament where thousands of fishermen wade into the Matan Fada river together.", start: "2026-02-11", end: "2026-02-14", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7d/Argungu_fishing_and_cultural_festival_23.jpg/960px-Argungu_fishing_and_cultural_festival_23.jpg" },
  { name: "Festival sur le Niger", destinationName: "Segou, Mali", description: "Celebrated West African arts and music festival hosted along the banks of the Niger River.", start: "2026-02-04", end: "2026-02-08", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Roundabout_in_Segou_1.jpg/960px-Roundabout_in_Segou_1.jpg" },
  { name: "Carnaval de Negros y Blancos", destinationName: "Pasto, Colombia", description: "UNESCO-recognised Andean carnival featuring giant artisanal floats, chalk dust, and street music.", start: "2026-01-02", end: "2026-01-07", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/e/e3/Pasto_20060106_001.jpg" },
  { name: "Aloha Festivals", destinationName: "Honolulu, USA", description: "Hawaii's premier statewide cultural celebration showcasing hula, floral parades, and Polynesian traditions.", start: "2026-09-05", end: "2026-09-26", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/62/Hula_Kahiko_Hawaii_Volcanoes_National_Park_01.jpg/960px-Hula_Kahiko_Hawaii_Volcanoes_National_Park_01.jpg" },
  { name: "Losar (Sikkimese New Year)", destinationName: "Gangtok, India", description: "Joyous Himalayan New Year celebrated in Sikkim's monasteries with masked Cham dances and festive feasts.", start: "2026-02-18", end: "2026-02-20", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/63/Getting_ready_for_Losar.jpg/960px-Getting_ready_for_Losar.jpg" },
  { name: "Gudi Padwa", destinationName: "Pune, India", description: "Maharashtrian traditional spring New Year marked by floral rangoli, hoisted silk gudis, and cultural processions.", start: "2026-03-19", end: "2026-03-19", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/34/A_new_year_procession_on_Gudi_Padwa_festival%2C_Dombivli_Maharashtra.jpg/960px-A_new_year_procession_on_Gudi_Padwa_festival%2C_Dombivli_Maharashtra.jpg" },
  { name: "Tansen Samaroh", destinationName: "Gwalior, India", description: "Prestigious Hindustani classical music festival held near Tansen's historic tomb in Gwalior.", start: "2026-12-18", end: "2026-12-22", category: "MUSIC", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/15/Gwalior_Fort_front.jpg/960px-Gwalior_Fort_front.jpg" },
  { name: "Bali Jatra", destinationName: "Cuttack, India", description: "One of Asia's largest open trade fairs on the Mahanadi riverbanks honoring Odisha's ancient maritime voyages.", start: "2026-11-24", end: "2026-12-01", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8b/Balijatra_cuttack.JPG/960px-Balijatra_cuttack.JPG" },
  { name: "Andong Mask Dance Festival", destinationName: "Andong, South Korea", description: "International folk mask performance festival hosted in Korea's historic cultural capital of Andong.", start: "2026-09-25", end: "2026-10-04", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Panoramic_view_of_Andong_City.jpg/960px-Panoramic_view_of_Andong_City.jpg" },
  { name: "MassKara Festival", destinationName: "Bacolod, Philippines", description: "Bacolod's famous Festival of Smiles featuring kaleidoscopic smiling masks and electrifying street dances.", start: "2026-10-16", end: "2026-10-18", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b4/CVP_4421.jpg/960px-CVP_4421.jpg" },
  { name: "Queenstown Winter Festival", destinationName: "Queenstown, New Zealand", description: "Southern Hemisphere's classic alpine winter celebration with mountain events, fireworks, and concerts.", start: "2026-06-25", end: "2026-06-28", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c9/Queenstown_1_%288168013172%29.jpg/960px-Queenstown_1_%288168013172%29.jpg" },
  { name: "Beltane Fire Festival", destinationName: "Edinburgh, Scotland", description: "Dramatic modern fire ritual welcoming summer atop Edinburgh's Calton Hill with drummers and torchlight.", start: "2026-04-30", end: "2026-05-01", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/BeltaneFireFest.JPG/960px-BeltaneFireFest.JPG" },
  { name: "Karneval der Kulturen", destinationName: "Berlin, Germany", description: "Berlin's multicultural Whitsun street carnival uniting hundreds of global music, dance, and costume groups.", start: "2026-05-22", end: "2026-05-25", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/d/d7/Karneval_der_Kulturen_in_Berlin.jpg" },
  { name: "Vappu", destinationName: "Helsinki, Finland", description: "Joyous Finnish spring carnival filled with student caps, harbor picnics, and celebratory sparkling drinks.", start: "2026-04-30", end: "2026-05-01", category: "SEASONAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/49/Thingst%C3%A4tte_Heidelberg_Walpurgisnacht_1.JPG/960px-Thingst%C3%A4tte_Heidelberg_Walpurgisnacht_1.JPG" },
  { name: "Fiesta de San Juan", destinationName: "Iquitos, Peru", description: "Peruvian Amazon's biggest riverside celebration honoring Saint John with juane feasts and jungle festivities.", start: "2026-06-24", end: "2026-06-24", category: "CULTURAL", image: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/Plaza_de_Armas_en_Iquitos.jpg/960px-Plaza_de_Armas_en_Iquitos.jpg" },
  { name: "Feast of Our Lady of Guadalupe", destinationName: "Mexico City, Mexico", description: "Major Catholic pilgrimage drawing millions of devotees with mariachi serenades and colorful dances to Tepeyac Hill.", start: "2026-12-11", end: "2026-12-12", category: "RELIGIOUS", image: "https://upload.wikimedia.org/wikipedia/commons/2/2c/Virgen_de_guadalupe1.jpg" }
];

const shiftToCurrentYear = (isoDateStr) => {
  const [, month, day] = String(isoDateStr).split("-");
  const currentYear = new Date().getFullYear();
  return new Date(`${currentYear}-${month}-${day}`);
};

let syncPromise = null;
let imagesSynced = false;

const festivalListCache = new Map();
const FEST_CACHE_TTL = 5 * 60 * 1000;
const MAX_FEST_CACHE = 50;

const setFestivalListCache = (key, value) => {
  if (festivalListCache.size >= MAX_FEST_CACHE && !festivalListCache.has(key)) {
    const oldest = festivalListCache.keys().next().value;
    if (oldest !== undefined) festivalListCache.delete(oldest);
  }
  festivalListCache.set(key, value);
};

const seedFestivalsIfEmpty = async () => {
  if (imagesSynced && process.env.NODE_ENV !== "test") return;

  const count = await Festival.countDocuments();
  if (count >= CURATED_FESTIVALS.length && imagesSynced) return;

  if (syncPromise) {
    return syncPromise;
  }

  syncPromise = (async () => {
    try {
      const existingDocs = await Festival.find({}).select("name image").lean();
      const existingByName = new Map(
        existingDocs.map((d) => [String(d.name || "").trim().toLowerCase(), d])
      );

      const bulkImageUpdates = [];

      for (let i = 0; i < CURATED_FESTIVALS.length; i++) {
        const fest = CURATED_FESTIVALS[i];
        const key = fest.name.trim().toLowerCase();
        const existing = existingByName.get(key);

        if (existing) {
          if (fest.image && existing.image !== fest.image) {
            bulkImageUpdates.push({
              updateOne: {
                filter: { _id: existing._id },
                update: { $set: { image: fest.image } },
              },
            });
          }
          continue;
        }

        try {
          const destination = await findOrCreateDestinationByName(fest.destinationName);
          const startDate = shiftToCurrentYear(fest.start);
          let endDate = shiftToCurrentYear(fest.end);
          if (endDate < startDate) {
            endDate.setFullYear(endDate.getFullYear() + 1);
          }

          const imageUrl = fest.image || getDestinationImage(fest.destinationName);

          await Festival.create({
            name: fest.name,
            destination: destination._id,
            description: fest.description,
            startDate,
            endDate,
            category: fest.category,
            image: imageUrl,
          });
          existingByName.set(key, { name: fest.name, image: imageUrl });
        } catch (e) {
          console.warn("Festival seed skipped:", fest.name, e.message);
        }
      }

      if (bulkImageUpdates.length > 0) {
        await Festival.bulkWrite(bulkImageUpdates);
      }
      festivalListCache.clear();
      imagesSynced = true;
    } finally {
      syncPromise = null;
    }
  })();

  return syncPromise;
};

const VALID_FESTIVAL_CATEGORIES = new Set(["CULTURAL", "MUSIC", "FOOD", "RELIGIOUS", "SEASONAL", "OTHER"]);

export const getAllFestivals = async (queryParams = {}) => {
  await seedFestivalsIfEmpty();

  const rawCategory = typeof queryParams.category === "string" ? queryParams.category.trim().toUpperCase() : "";
  const page = Math.max(1, parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(queryParams.limit, 10) || 100));
  const query = {};
  if (rawCategory && VALID_FESTIVAL_CATEGORIES.has(rawCategory)) {
    query.category = rawCategory;
  }

  const cacheKey = `${rawCategory || "ALL"}_${page}_${limit}`;
  if (process.env.NODE_ENV !== "test") {
    const cached = festivalListCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < FEST_CACHE_TTL) {
      return cached.data;
    }
  }

  const skip = (page - 1) * limit;
  const [festivals, count] = await Promise.all([
    Festival.find(query).populate("destination").sort({ startDate: 1 }).skip(skip).limit(limit).lean(),
    Festival.countDocuments(query),
  ]);

  const result = {
    festivals,
    pagination: {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit) || 1,
    },
  };

  if (process.env.NODE_ENV !== "test") {
    setFestivalListCache(cacheKey, { data: result, timestamp: Date.now() });
  }
  return result;
};

export const searchFestivals = async (keyword) => {
  await seedFestivalsIfEmpty();
  const safeInput = typeof keyword === "string" ? keyword : "";
  if (!safeInput.trim()) return getAllFestivals();

  const words = safeInput
    .trim()
    .slice(0, 50)
    .split(/\s+/)
    .map((w) => escapeRegex(w))
    .filter(Boolean)
    .map((w) => new RegExp(w, "i"));
  if (words.length === 0) return getAllFestivals();

  const festivals = await Festival.find({
    $and: words.map((regex) => ({ name: regex })),
  })
    .populate("destination")
    .limit(30)
    .lean();

  // Also match on populated destination name/city/country
  const allFestivals = await Festival.find({}).populate("destination").sort({ startDate: 1 }).limit(500).lean();
  const destinationMatches = allFestivals.filter((f) =>
    words.every(
      (regex) =>
        regex.test(f.name) ||
        regex.test(f.destination?.name || "") ||
        regex.test(f.destination?.city || "") ||
        regex.test(f.destination?.country || "") ||
        regex.test(f.category || "")
    )
  );

  const merged = [...festivals, ...destinationMatches]
    .filter((f, idx, arr) => arr.findIndex((x) => x._id.toString() === f._id.toString()) === idx)
    .slice(0, 50);

  return { festivals: merged };
};
