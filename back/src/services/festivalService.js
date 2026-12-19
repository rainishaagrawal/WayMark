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
  { name: "Fuji Rock Festival", destinationName: "Naeba, Japan", description: "An annual rock festival held in Naeba Ski Resort.", start: "2026-07-24", end: "2026-07-26", category: "MUSIC" },
  { name: "Lollapalooza", destinationName: "Chicago, USA", description: "An annual four-day music festival held in Grant Park.", start: "2026-07-30", end: "2026-08-02", category: "MUSIC" },
  { name: "Ultra Music Festival", destinationName: "Miami, USA", description: "An annual outdoor electronic music festival.", start: "2026-03-27", end: "2026-03-29", category: "MUSIC" },
  { name: "Comic-Con International", destinationName: "San Diego, USA", description: "A comic book convention and multigenre entertainment event.", start: "2026-07-23", end: "2026-07-26", category: "CULTURAL" },
  { name: "Notting Hill Carnival", destinationName: "London, UK", description: "An annual Caribbean carnival event.", start: "2026-08-30", end: "2026-08-31", category: "CULTURAL" },
  { name: "Bermuda Carnival", destinationName: "Hamilton, Bermuda", description: "A vibrant Caribbean carnival celebration.", start: "2026-06-12", end: "2026-06-15", category: "CULTURAL" },
  { name: "Calgary Stampede", destinationName: "Calgary, Canada", description: "An annual rodeo, exhibition, and festival.", start: "2026-07-03", end: "2026-07-12", category: "CULTURAL" },
  { name: "Inti Raymi", destinationName: "Cusco, Peru", description: "A religious ceremony of the Inca Empire in honor of the sun god Inti.", start: "2026-06-24", end: "2026-06-24", category: "RELIGIOUS" },
  { name: "Pushkar Camel Fair", destinationName: "Pushkar, India", description: "An annual multi-day livestock fair and cultural fete.", start: "2026-11-15", end: "2026-11-23", category: "CULTURAL" },
  { name: "Vivid Sydney", destinationName: "Sydney, Australia", description: "An annual festival of light, music and ideas.", start: "2026-05-22", end: "2026-06-13", category: "CULTURAL" },
  { name: "White Nights Festival", destinationName: "St. Petersburg, Russia", description: "An annual international arts festival during the season of the midnight sun.", start: "2026-05-26", end: "2026-07-23", category: "CULTURAL" },
  { name: "Montreux Jazz Festival", destinationName: "Montreux, Switzerland", description: "A music festival held annually in Switzerland, on the Lake Geneva shoreline.", start: "2026-07-03", end: "2026-07-18", category: "MUSIC" },
  { name: "Roskilde Festival", destinationName: "Roskilde, Denmark", description: "A Danish music festival held south of Roskilde.", start: "2026-06-27", end: "2026-07-04", category: "MUSIC" },
  { name: "Sziget Festival", destinationName: "Budapest, Hungary", description: "One of the largest music and cultural festivals in Europe.", start: "2026-08-05", end: "2026-08-11", category: "MUSIC" },
  { name: "Hellfest", destinationName: "Clisson, France", description: "A French rock festival focusing on heavy metal music.", start: "2026-06-19", end: "2026-06-21", category: "MUSIC" },
  { name: "Electric Daisy Carnival", destinationName: "Las Vegas, USA", description: "A globally renowned electronic dance music festival.", start: "2026-05-15", end: "2026-05-17", category: "MUSIC" },
  { name: "Taste of Chicago", destinationName: "Chicago, USA", description: "The world's largest food festival.", start: "2026-07-08", end: "2026-07-12", category: "FOOD" },
  { name: "Pizzafest", destinationName: "Naples, Italy", description: "A celebration of pizza in its birthplace.", start: "2026-09-04", end: "2026-09-13", category: "FOOD" },
  { name: "Salon du Chocolat", destinationName: "Paris, France", description: "A yearly trade fair for the international chocolate industry.", start: "2026-10-28", end: "2026-11-01", category: "FOOD" },
  { name: "Melbourne Food and Wine Festival", destinationName: "Melbourne, Australia", description: "A gastronomic event celebrating food and wine.", start: "2026-03-13", end: "2026-03-22", category: "FOOD" },
  { name: "Strasbourg Christmas Market", destinationName: "Strasbourg, France", description: "One of the oldest and most famous Christmas markets in Europe.", start: "2026-11-27", end: "2026-12-30", category: "CULTURAL" },
  { name: "Sunburn Festival", destinationName: "Goa, India", description: "Asia's biggest electronic dance music festival on the beaches of Goa.", start: "2026-12-27", end: "2026-12-29", category: "MUSIC" },
  { name: "Hornbill Festival", destinationName: "Kohima, India", description: "The 'Festival of Festivals' showcasing the rich culture of Nagaland tribes.", start: "2026-12-01", end: "2026-12-10", category: "CULTURAL" },
  { name: "Mevlana Whirling Dervishes Festival", destinationName: "Konya, Turkey", description: "A spiritual and mesmerizing Sufi festival honoring the poet Rumi.", start: "2026-12-10", end: "2026-12-17", category: "RELIGIOUS" },
  { name: "Chichibu Night Festival", destinationName: "Saitama, Japan", description: "A famous Japanese winter festival featuring massive, ornate floats and fireworks.", start: "2026-12-02", end: "2026-12-03", category: "CULTURAL" },
  { name: "SnowGlobe Music Festival", destinationName: "South Lake Tahoe, USA", description: "An outdoor winter music festival combining skiing and electronic music.", start: "2026-12-29", end: "2026-12-31", category: "MUSIC" },
  { name: "Hogmanay", destinationName: "Edinburgh, Scotland", description: "Scotland's world-famous New Year celebration with street parties and firework displays.", start: "2026-12-30", end: "2026-12-31", category: "CULTURAL" },
  { name: "Wonderfruit", destinationName: "Pattaya, Thailand", description: "An annual gathering that explores art, music, food, and wellness in beautiful fields.", start: "2026-12-10", end: "2026-12-14", category: "MUSIC" },
  { name: "Krampusnacht", destinationName: "Salzburg, Austria", description: "A traditional European winter festival where people dress as Krampus.", start: "2026-12-05", end: "2026-12-06", category: "CULTURAL" },
  { name: "Christmas", destinationName: "Global", description: "The worldwide celebration of Christmas with lights, feasts, and gift-giving.", start: "2026-12-25", end: "2026-12-25", category: "RELIGIOUS" },
  { name: "New Year's Eve", destinationName: "Global", description: "Worldwide celebrations ringing in the new year with spectacular fireworks and parties.", start: "2026-12-31", end: "2026-12-31", category: "CULTURAL" },
  { name: "Halloween", destinationName: "Global", description: "Global spooky celebrations featuring costumes, trick-or-treating, and haunted houses.", start: "2026-10-31", end: "2026-10-31", category: "CULTURAL" },
  { name: "Durga Puja", destinationName: "Kolkata, India", description: "Grand cultural and religious festival celebrating Goddess Durga with artistic pandals, music, and traditional feasts.", start: "2026-10-17", end: "2026-10-21", category: "CULTURAL" },
  { name: "Ganesh Chaturthi", destinationName: "Mumbai, India", description: "Vibrant ten-day Hindu celebration honoring Lord Ganesha with ornate idols, processions, and festive sweets.", start: "2026-09-14", end: "2026-09-24", category: "RELIGIOUS" },
  { name: "Navratri & Garba", destinationName: "Ahmedabad, India", description: "Nine nights of energetic Garba and Dandiya Raas folk dance in colorful traditional attire.", start: "2026-10-11", end: "2026-10-19", category: "CULTURAL" },
  { name: "Onam", destinationName: "Kochi, India", description: "Kerala's harvest festival famous for floral pookalam carpets, snake boat races, and the grand Onasadya feast.", start: "2026-08-25", end: "2026-08-27", category: "CULTURAL" },
  { name: "Pongal", destinationName: "Chennai, India", description: "South India's four-day harvest thanksgiving festival featuring decorated courtyards and ceremonial sweet rice.", start: "2026-01-14", end: "2026-01-17", category: "SEASONAL" },
  { name: "Baisakhi", destinationName: "Amritsar, India", description: "Punjabi spring harvest festival marked by bhangra folk dances, fairs, and celebrations at the Golden Temple.", start: "2026-04-13", end: "2026-04-14", category: "SEASONAL" },
  { name: "Lohri", destinationName: "Chandigarh, India", description: "Warm winter harvest festival celebrated around bonfires with folk songs, sesame sweets, and popcorn.", start: "2026-01-13", end: "2026-01-13", category: "SEASONAL" },
  { name: "Rath Yatra", destinationName: "Puri, India", description: "Historic chariot festival where colossal wooden chariots carry deities through cheering crowds in Puri.", start: "2026-07-16", end: "2026-07-24", category: "RELIGIOUS" },
  { name: "Rann Utsav", destinationName: "Kutch, India", description: "Cultural desert carnival on the white salt flats of Kutch featuring folk music, crafts, and moonlit nights.", start: "2026-11-01", end: "2026-12-31", category: "CULTURAL" },
  { name: "Hemis Festival", destinationName: "Leh, India", description: "Buddhist monastery festival in Ladakh renowned for masked Cham dances and traditional Tibetan music.", start: "2026-06-25", end: "2026-06-26", category: "CULTURAL" },
  { name: "Ziro Festival of Music", destinationName: "Ziro, India", description: "Scenic outdoor indie music festival set amidst the lush rice fields and pine hills of Arunachal Pradesh.", start: "2026-09-24", end: "2026-09-27", category: "MUSIC" },
  { name: "Jaipur Literature Festival", destinationName: "Jaipur, India", description: "One of the world's largest free literary gatherings bringing authors, thinkers, and cultural performances to Jaipur.", start: "2026-01-15", end: "2026-01-19", category: "CULTURAL" },
  { name: "Konark Dance Festival", destinationName: "Konark, India", description: "Classical Indian dance showcase held against the illuminated backdrop of the historic Konark Sun Temple.", start: "2026-12-01", end: "2026-12-05", category: "CULTURAL" },
  { name: "Bihu Festival", destinationName: "Guwahati, India", description: "Assam's joyous spring celebration featuring Bihu folk dances, traditional drums, and community feasts.", start: "2026-04-14", end: "2026-04-20", category: "SEASONAL" },
  { name: "Mysuru Dasara", destinationName: "Mysuru, India", description: "Royal ten-day celebration culminating in the illuminated Mysore Palace and grand Jumbo Savari procession.", start: "2026-10-11", end: "2026-10-20", category: "CULTURAL" },
  { name: "Eid al-Fitr", destinationName: "Global", description: "Joyous celebration marking the end of Ramadan with morning prayers, festive feasts, sweets, and family gatherings.", start: "2026-03-20", end: "2026-03-21", category: "RELIGIOUS" },
  { name: "Eid al-Adha", destinationName: "Global", description: "Major Islamic festival centered on devotion, charity, community prayers, and shared celebratory meals.", start: "2026-05-27", end: "2026-05-30", category: "RELIGIOUS" },
  { name: "Easter Celebrations", destinationName: "Vatican City, Italy", description: "Solemn and festive Christian celebration marked by St. Peter's Square gatherings, parades, and spring traditions.", start: "2026-04-05", end: "2026-04-06", category: "RELIGIOUS" },
  { name: "Hanukkah", destinationName: "Jerusalem, Israel", description: "The eight-day Jewish Festival of Lights celebrated with menorah lightings, songs, and traditional dishes.", start: "2026-12-04", end: "2026-12-12", category: "RELIGIOUS" },
  { name: "Vesak (Buddha Day)", destinationName: "Kandy, Sri Lanka", description: "Colorful Buddhist celebration featuring glowing paper lanterns, temple ceremonies, and illuminated street displays.", start: "2026-05-01", end: "2026-05-02", category: "RELIGIOUS" },
  { name: "Loy Krathong", destinationName: "Chiang Mai, Thailand", description: "Enchanting Thai Festival of Lights where candlelit lotus floats and sky lanterns illuminate rivers and night skies.", start: "2026-11-24", end: "2026-11-26", category: "CULTURAL" },
  { name: "Thaipusam", destinationName: "Kuala Lumpur, Malaysia", description: "Dramatic Hindu festival featuring colorful kavadi processions leading up the iconic Batu Caves steps.", start: "2026-02-01", end: "2026-02-01", category: "RELIGIOUS" },
  { name: "Seollal (Korean New Year)", destinationName: "Seoul, South Korea", description: "Traditional Lunar New Year in Korea with ancestral rites, hanbok attire, folk games, and tteokguk soup.", start: "2026-02-17", end: "2026-02-19", category: "SEASONAL" },
  { name: "Tet (Vietnamese New Year)", destinationName: "Hanoi, Vietnam", description: "Vietnam's biggest annual holiday welcoming spring with peach blossoms, lion dances, and family reunions.", start: "2026-02-17", end: "2026-02-21", category: "SEASONAL" },
  { name: "Bastille Day", destinationName: "Paris, France", description: "France's national celebration featuring Champs-Elysees military parades, concerts, and Eiffel Tower fireworks.", start: "2026-07-14", end: "2026-07-14", category: "CULTURAL" },
  { name: "San Fermin (Running of the Bulls)", destinationName: "Pamplona, Spain", description: "Iconic weeklong Spanish fiesta famous for morning bull runs, brass bands, and white-and-red street celebrations.", start: "2026-07-06", end: "2026-07-14", category: "CULTURAL" },
  { name: "Fallas of Valencia", destinationName: "Valencia, Spain", description: "Spectacular street festival featuring towering satirical sculptures, fireworks, and a dramatic final night bonfire.", start: "2026-03-15", end: "2026-03-19", category: "CULTURAL" },
  { name: "Cologne Carnival", destinationName: "Cologne, Germany", description: "One of Europe's liveliest street carnivals with whimsical costumes, Rose Monday parades, and folk music.", start: "2026-02-12", end: "2026-02-18", category: "CULTURAL" },
  { name: "Trinidad and Tobago Carnival", destinationName: "Port of Spain, Trinidad & Tobago", description: "Explosive Caribbean carnival celebrating steelpan music, soca rhythms, and dazzling masquerade bands.", start: "2026-02-16", end: "2026-02-17", category: "MUSIC" },
  { name: "Midsummer (Midsommar)", destinationName: "Stockholm, Sweden", description: "Beloved Nordic summer solstice celebration with flower crowns, maypole dancing, and lakeside gatherings.", start: "2026-06-19", end: "2026-06-21", category: "SEASONAL" },
  { name: "Up Helly Aa", destinationName: "Lerwick, Scotland", description: "Dramatic winter fire festival in Shetland featuring torchlit Viking processions and the burning of a galley ship.", start: "2026-01-27", end: "2026-01-28", category: "CULTURAL" },
  { name: "SXSW (South by Southwest)", destinationName: "Austin, USA", description: "Global convergence of live music showcases, independent film premieres, and interactive culture in Austin.", start: "2026-03-12", end: "2026-03-21", category: "MUSIC" },
  { name: "Primavera Sound", destinationName: "Barcelona, Spain", description: "Premier European seaside music festival hosting diverse indie, electronic, and global headliners in Barcelona.", start: "2026-06-03", end: "2026-06-07", category: "MUSIC" },
  { name: "Bonnaroo Music Festival", destinationName: "Manchester, USA", description: "Four-day Tennessee camping and music festival celebrating rock, hip-hop, electronic, and community spirit.", start: "2026-06-11", end: "2026-06-14", category: "MUSIC" },
  { name: "Salzburg Festival", destinationName: "Salzburg, Austria", description: "World-renowned summer celebration of opera, classical concerts, and theatre in Mozart's birthplace.", start: "2026-07-18", end: "2026-08-30", category: "MUSIC" },
  { name: "Sanja Matsuri", destinationName: "Tokyo, Japan", description: "One of Tokyo's three great Shinto festivals with lively mikoshi portable shrine parades in Asakusa.", start: "2026-05-15", end: "2026-05-17", category: "CULTURAL" },
  { name: "Venice Biennale", destinationName: "Venice, Italy", description: "Prestigious international exhibition of contemporary art and national pavilions set across historic Venice.", start: "2026-05-09", end: "2026-11-22", category: "CULTURAL" },
  { name: "Tapati Rapa Nui", destinationName: "Easter Island, Chile", description: "Vibrant Polynesian cultural festival celebrating Rapa Nui heritage through music, dance, body art, and traditional sports.", start: "2026-02-01", end: "2026-02-14", category: "CULTURAL" },
  { name: "Taste of London", destinationName: "London, UK", description: "Open-air culinary showcase in Regent's Park featuring top London chefs, tasting plates, and artisan drinks.", start: "2026-06-17", end: "2026-06-21", category: "FOOD" },
  { name: "Dubai Food Festival", destinationName: "Dubai, UAE", description: "Citywide gastronomic celebration highlighting Emirati heritage, beach canteens, and Michelin-starred dining.", start: "2026-04-24", end: "2026-05-10", category: "FOOD" },
  { name: "Singapore Food Festival", destinationName: "Singapore, Singapore", description: "Celebration of Singapore's multicultural culinary heritage from UNESCO-recognized hawker stalls to modern dining.", start: "2026-07-10", end: "2026-07-26", category: "FOOD" }
];

const shiftToCurrentYear = (isoDateStr) => {
  const [, month, day] = String(isoDateStr).split("-");
  const currentYear = new Date().getFullYear();
  return new Date(`${currentYear}-${month}-${day}`);
};

let syncPromise = null;

const seedFestivalsIfEmpty = async () => {
  const count = await Festival.countDocuments();
  if (count >= CURATED_FESTIVALS.length) return;

  if (syncPromise) {
    return syncPromise;
  }

  syncPromise = (async () => {
    try {
      const existingDocs = await Festival.find({}).select("name").lean();
      const existingNames = new Set(existingDocs.map((d) => String(d.name || "").trim().toLowerCase()));

      for (let i = 0; i < CURATED_FESTIVALS.length; i++) {
        const fest = CURATED_FESTIVALS[i];
        if (existingNames.has(fest.name.trim().toLowerCase())) continue;

        try {
          const destination = await findOrCreateDestinationByName(fest.destinationName);
          const startDate = shiftToCurrentYear(fest.start);
          let endDate = shiftToCurrentYear(fest.end);
          if (endDate < startDate) {
            endDate.setFullYear(endDate.getFullYear() + 1);
          }

          const imageUrl = getDestinationImage(fest.destinationName);

          await Festival.create({
            name: fest.name,
            destination: destination._id,
            description: fest.description,
            startDate,
            endDate,
            category: fest.category,
            image: imageUrl,
          });
          existingNames.add(fest.name.trim().toLowerCase());
        } catch (e) {
          console.warn("Festival seed skipped:", fest.name, e.message);
        }
      }
    } finally {
      syncPromise = null;
    }
  })();

  return syncPromise;
};

export const getAllFestivals = async (queryParams = {}) => {
  await seedFestivalsIfEmpty();

  const { category } = queryParams;
  const page = Math.max(1, parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(queryParams.limit, 10) || 100));
  const query = {};
  if (category) query.category = category;

  const skip = (page - 1) * limit;
  const [festivals, count] = await Promise.all([
    Festival.find(query).populate("destination").sort({ startDate: 1 }).skip(skip).limit(limit),
    Festival.countDocuments(query),
  ]);

  return { festivals, pagination: { total: count, page, limit } };
};

export const searchFestivals = async (keyword) => {
  await seedFestivalsIfEmpty();
  if (!keyword) return getAllFestivals();

  const words = keyword
    .trim()
    .slice(0, 50)
    .split(/\s+/)
    .map((w) => escapeRegex(w))
    .filter(Boolean)
    .map((w) => new RegExp(w, "i"));
  if (words.length === 0) return getAllFestivals();
  
  const festivals = await Festival.find({
    $and: words.map(regex => ({ name: regex }))
  }).populate("destination").limit(30);

  // Also match on populated destination name/city/country
  const allFestivals = await Festival.find({}).populate("destination");
  const destinationMatches = allFestivals.filter(f => 
    words.every(regex => 
      regex.test(f.name) ||
      regex.test(f.destination?.name || "") || 
      regex.test(f.destination?.city || "") || 
      regex.test(f.destination?.country || "") ||
      regex.test(f.category || "")
    )
  );

  const merged = [...festivals, ...destinationMatches].filter(
    (f, idx, arr) => arr.findIndex((x) => x._id.toString() === f._id.toString()) === idx
  );

  return { festivals: merged };
};
