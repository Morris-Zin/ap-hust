// Original IELTS Academic mock (all text written for this project, official format).
// API-shaped (TestContent + proposed Part.groups / Part.transcript). Lift into core seeds.
import type { ExamTest } from "../types";
import { type Key, makePart, opts, roman } from "./build";

export const key: Key = {};

const gap = (prompt: string, answer: string | string[], explanation?: string, max_words = 2) => ({
  qtype: "gap_fill" as const,
  prompt,
  answer,
  explanation,
  max_words,
});
const mcq = (prompt: string, options: string[], answer: string, explanation?: string) => ({
  qtype: "mcq" as const,
  prompt,
  options: opts(...options),
  answer,
  explanation,
});
const tf = (prompt: string, answer: string, explanation?: string) => ({ qtype: "tfng" as const, prompt, answer, explanation });
const yn = (prompt: string, answer: string, explanation?: string) => ({ qtype: "ynng" as const, prompt, answer, explanation });
const match = (prompt: string, answer: string, explanation?: string) => ({ qtype: "matching" as const, prompt, answer, explanation });

/* ───────────────────────────── LISTENING ───────────────────────────── */

const L1 = makePart(key, {
  id: "l1",
  section: "listening",
  order: 1,
  title: "Part 1",
  instructions: "A phone call to a leisure centre about joining.",
  passage: null,
  audio_url: null,
  transcript: `RECEPTIONIST: Good morning, Riverside Leisure Centre, Hannah speaking. How can I help?
CALLER: Hi. I'd like to join the centre. I picked up one of your leaflets about the new memberships.
RECEPTIONIST: Of course. I can take your details over the phone. Could I have your full name, please?
CALLER: Yes, it's Daniel Okafor. That's O, K, A, F, O, R.
RECEPTIONIST: Thank you. And your address?
CALLER: Forty-two Harbour Road, in Westfield.
RECEPTIONIST: Forty-two Harbour Road. And the postcode?
CALLER: W, F, seven, three, L, P.
RECEPTIONIST: Lovely. Now, which membership were you thinking of? We have Standard, Family and Off-Peak.
CALLER: Well, I work shifts, so I'm usually free during the day. I think Off-Peak would suit me best.
RECEPTIONIST: Off-Peak gives you access before four p.m. on weekdays. That's twenty-eight pounds a month. Oh, sorry, I'm reading the old leaflet. The price went up in September. It's now thirty-one pounds.
CALLER: That's fine.
RECEPTIONIST: Can I ask how you heard about us?
CALLER: A colleague mentioned the pool. Well, actually, I first saw an advert in the local newspaper, and then my colleague told me more about it.
RECEPTIONIST: I'll put newspaper, then. We also ask new members about their main interest, so we can book the right induction.
CALLER: Mainly swimming. I'd like to try the climbing wall at some point too.
RECEPTIONIST: The climbing wall needs a separate safety course, which runs on Saturdays, so for now I'll book you a swimming induction with our instructor, Marta.
CALLER: When is the earliest I could do that?
RECEPTIONIST: Monday's full, so the earliest would be Tuesday the fourteenth at half past ten.
CALLER: Perfect.
RECEPTIONIST: You'll need to bring a passport-sized photo for your membership card, and please bring a padlock for the lockers. We don't provide those any more.
CALLER: Anything else?
RECEPTIONIST: Just one more thing. Our car park is free for members for up to three hours. After that it's the normal hourly charge.
CALLER: Great, thanks for your help.`,
  groups: [
    {
      from: 1,
      to: 10,
      instructions: "Complete the form below. Write ONE WORD AND/OR A NUMBER for each answer.",
      options: null,
      qs: [
        gap("Surname: ___", ["okafor"], "He spells it out: O, K, A, F, O, R.", 1),
        gap("Address: 42 ___ Road, Westfield", ["harbour"], "“Forty-two Harbour Road, in Westfield.”", 1),
        gap("Postcode: ___", ["wf7 3lp", "wf73lp"], "“W, F, seven, three, L, P.”"),
        gap("Membership type: ___", ["off-peak", "off peak", "offpeak"], "He works shifts and chooses Off-Peak.", 1),
        gap("Monthly cost: £___", ["31", "thirty-one", "thirty one"], "£28 was the old price. It rose to £31 in September.", 1),
        gap("Heard about the centre from: the local ___", ["newspaper"], "The colleague came later. The receptionist writes “newspaper”.", 1),
        gap("Main interest: ___", ["swimming"], "Climbing needs a separate course, so the induction is for swimming.", 1),
        gap("Induction: Tuesday the ___ at 10.30", ["14th", "14", "fourteenth"], "Monday is full. The earliest is Tuesday the fourteenth.", 1),
        gap("Bring: a photo and a ___", ["padlock"], "“Please bring a padlock for the lockers.”", 1),
        gap("Free parking for up to ___ hours", ["3", "three"], "“Free for members for up to three hours.”", 1),
      ],
    },
  ],
});

const L2 = makePart(key, {
  id: "l2",
  section: "listening",
  order: 2,
  title: "Part 2",
  instructions: "A guide welcomes visitors to a botanical garden that has just reopened.",
  passage: null,
  audio_url: null,
  transcript: `GUIDE: Good morning, everyone, and welcome to Hollowmere Gardens. As many of you know, we've been closed for nearly two years, so it's wonderful to see visitors here again.
GUIDE: Many people assume we closed to build the new visitor centre, and it's true that the centre is new. But the real reason was the storm of 2023, which brought down large sections of the old Victorian walls. Those had to be rebuilt stone by stone.
GUIDE: The work wasn't cheap. The council gave us a grant, and a national heritage charity offered expert advice, but almost seventy percent of the money came from ordinary people in the town, through our public appeal. We're very grateful.
GUIDE: A few things have changed. Our guided tours still cost three pounds, and you could always book them online. What's new is that we now offer them in Spanish, Mandarin and French as well as English.
GUIDE: Dogs on leads are welcome, and all the lawns are open for walking and picnics. The one thing we ask is that you don't feed the ducks and swans. Bread makes them ill.
GUIDE: The café is in the same place, by the main gate, and still closes at five. But now most of the vegetables on the menu come straight from our own kitchen garden.
GUIDE: Now let me tell you about some areas to visit. Starting with the Rose Walk: it's beautiful in June, but there are steps at the main entrance, so if you're using a wheelchair, please use the side path by the greenhouse.
GUIDE: The Fern House is one of our oldest buildings. Inside you'll find tree ferns originally collected in Chile and Brazil.
GUIDE: Down at the Lake, we've built a new wooden viewing platform, so you can watch the herons without disturbing them.
GUIDE: The Kitchen Garden supplies the café, as I said, and every Saturday our gardeners run workshops there on growing your own food.
GUIDE: Finally, families will love the Children's Trail. Do note that it's closed in the mornings, because school groups use it until one o'clock.
GUIDE: Audio guides for the whole garden are available free at the visitor centre, and you might also notice the young oak trees we've planted near the car park.`,
  groups: [
    {
      from: 11,
      to: 15,
      instructions: "Choose the correct letter, A, B or C.",
      options: null,
      qs: [
        mcq("The main reason the garden closed was", ["to build a new visitor centre", "to repair damage to the old walls", "to replace the glasshouse heating"], "B", "The visitor centre is new, “but the real reason was the storm” that damaged the walls."),
        mcq("Most of the money for the restoration came from", ["the local council", "a national charity", "people in the town"], "C", "“Almost seventy percent of the money came from ordinary people in the town.”"),
        mcq("What is new about the guided tours?", ["They are now free.", "They are offered in more languages.", "They can be booked online."], "B", "Price is unchanged and online booking already existed. New languages were added."),
        mcq("Visitors are asked not to", ["feed the birds", "walk on the lawns", "bring dogs"], "A", "“Don't feed the ducks and swans.”"),
        mcq("What has changed about the café?", ["It uses vegetables grown in the garden.", "It stays open later.", "It has moved to a new location."], "A", "Same place, same hours, but vegetables come from the kitchen garden."),
      ],
    },
    {
      from: 16,
      to: 20,
      instructions: "Which feature does each area have? Choose FIVE answers from the box and write the correct letter, A–G.",
      options: opts(
        "a new viewing platform",
        "closed in the mornings",
        "plants from South America",
        "weekly workshops",
        "wheelchair access by a side path",
        "free audio guides",
        "recently planted trees",
      ),
      qs: [
        match("The Rose Walk", "E", "Steps at the entrance, so wheelchair users take the side path."),
        match("The Fern House", "C", "Tree ferns collected in Chile and Brazil."),
        match("The Lake", "A", "“A new wooden viewing platform.”"),
        match("The Kitchen Garden", "D", "Workshops every Saturday."),
        match("The Children's Trail", "B", "Closed in the mornings for school groups."),
      ],
    },
  ],
});

const L3 = makePart(key, {
  id: "l3",
  section: "listening",
  order: 3,
  title: "Part 3",
  instructions: "Two students, Leah and Tom, discuss their research project on bees in cities.",
  passage: null,
  audio_url: null,
  transcript: `TOM: So, Leah, Dr Hale wants a progress update on the bee project by Friday.
LEAH: Right. Should we start with why we chose the topic? She suggested urban transport, didn't she?
TOM: She did, but we went with bees because of your grandfather's hives. You'd watched him keep bees for years.
LEAH: True. That's what got me interested. Then there was the first survey site.
TOM: The park. It was ideal for bees, but the manager wouldn't give us permission to put the traps out.
LEAH: So we moved to the allotments. What did you make of the Morrison article?
TOM: The methods seemed solid to me.
LEAH: Yes, but the data is from 2009. So much has changed in cities since then.
TOM: I agree, it's out of date. We'll mention that.
LEAH: And the results. I honestly expected the rooftop gardens to have fewer species, which they did.
TOM: What surprised me was that the city-centre sites had higher numbers than the suburbs.
LEAH: Me too. Nobody predicted that.
TOM: Dr Hale also said eight sites was too many for the time we have. She recommended we focus on four.
LEAH: Fine. Now, who does what? Someone needs to contact the council about access to the rooftops.
TOM: I'll do that. I've already spoken to someone there.
LEAH: I'll draw the maps of the sites, I've got the software.
TOM: The literature review is big. Shall we split it?
LEAH: Yes, let's both work on that.
TOM: And the slides for the presentation?
LEAH: I'll prepare those. You're better with numbers, so could you check the statistics?
TOM: Sure, I'll check them.`,
  groups: [
    {
      from: 21,
      to: 25,
      instructions: "Choose the correct letter, A, B or C.",
      options: null,
      qs: [
        mcq("Why did the students choose bees as their topic?", ["Their tutor suggested it.", "One of them had personal experience of bees.", "There was a lot of published research."], "B", "Dr Hale suggested transport. They chose bees because of Leah's grandfather."),
        mcq("What problem did they have at the first survey site?", ["There were too few bees.", "They were refused permission.", "The weather was poor."], "B", "“The manager wouldn't give us permission.”"),
        mcq("What do they agree about the Morrison article?", ["Its methods were weak.", "It is out of date.", "It is too technical."], "B", "Tom thinks the methods are solid, and both agree the 2009 data is out of date."),
        mcq("Which result surprised them?", ["Higher numbers in the city centre", "Fewer species on rooftops", "More bees in wet weather"], "A", "Rooftops were expected. The city-centre numbers were the surprise."),
        mcq("What did their tutor recommend?", ["Reducing the number of sites", "Adding interviews", "Taking more photographs"], "A", "“Eight sites was too many… focus on four.”"),
      ],
    },
    {
      from: 26,
      to: 30,
      instructions: "Who will do each task? Write A for Leah, B for Tom, or C for both.",
      options: opts("Leah", "Tom", "both Leah and Tom"),
      qs: [
        match("contact the council", "B", "“I'll do that.” (Tom)"),
        match("draw the site maps", "A", "Leah has the software."),
        match("write the literature review", "C", "“Let's both work on that.”"),
        match("prepare the slides", "A", "“I'll prepare those.” (Leah)"),
        match("check the statistics", "B", "Tom is better with numbers."),
      ],
    },
  ],
});

const L4 = makePart(key, {
  id: "l4",
  section: "listening",
  order: 4,
  title: "Part 4",
  instructions: "A lecture on the history of refrigeration.",
  passage: null,
  audio_url: null,
  transcript: `LECTURER: Today I want to look at a technology most of us never think about: refrigeration.
LECTURER: Before mechanical cooling, people relied on natural ice. In winter, ice was cut in blocks from frozen lakes and stored in ice houses, which were often partly underground and insulated with straw, so that the ice lasted well into summer.
LECTURER: By the eighteen-hundreds this had become a global trade. Ice from New England was shipped from Boston to the Caribbean and even as far as India, which is remarkable given the length of the voyage.
LECTURER: The first refrigeration machines appeared in the mid-nineteenth century. Many used ammonia as the refrigerant. It worked well, but it was toxic, so leaks were dangerous.
LECTURER: Household refrigerators arrived in the nineteen-twenties, but at first they were far too expensive for most families. It took mass production to bring the price down.
LECTURER: Refrigerated railway cars had a huge effect on diet. Meat and fruit could now travel long distances, so city dwellers ate fresh produce from far away.
LECTURER: At home, the fridge changed shopping habits. Instead of buying food daily, people began to shop less often, buying larger amounts at a time.
LECTURER: Later, chemicals called CFCs replaced ammonia because they were safer to handle. Unfortunately, they turned out to damage the ozone layer, and they were phased out under international agreement.
LECTURER: Today, refrigeration and air conditioning together use around seventeen percent of the world's electricity.
LECTURER: Looking ahead, some researchers are developing fridges that use magnets instead of gas, which could be much more efficient.`,
  groups: [
    {
      from: 31,
      to: 40,
      instructions: "Complete the notes below. Write ONE WORD AND/OR A NUMBER for each answer.",
      options: null,
      qs: [
        gap("Natural ice was cut from frozen ___", ["lakes"], undefined, 1),
        gap("Ice houses were insulated with ___", ["straw"], undefined, 1),
        gap("Ice was shipped from Boston as far as ___", ["india"], undefined, 1),
        gap("Early machines used toxic ___", ["ammonia"], undefined, 1),
        gap("The first home fridges were too ___ for most families", ["expensive", "costly"], undefined, 1),
        gap("Refrigerated ___ cars changed people's diets", ["railway", "rail", "train"], undefined, 1),
        gap("People began to shop less ___", ["often", "frequently"], undefined, 1),
        gap("CFCs damaged the ___ layer", ["ozone"], undefined, 1),
        gap("Cooling uses about ___% of world electricity", ["17", "seventeen"], undefined, 1),
        gap("Future fridges may use ___ instead of gas", ["magnets"], undefined, 1),
      ],
    },
  ],
});

/* ───────────────────────────── READING ───────────────────────────── */

const R1 = makePart(key, {
  id: "r1",
  section: "reading",
  order: 1,
  title: "Passage 1",
  instructions: "You should spend about 20 minutes on Questions 1–13.",
  audio_url: null,
  transcript: null,
  passage: `# Reclaiming the Dark

For most of human history, the night sky was a shared inheritance. Today, more than 80 percent of the world's population lives under skies polluted by artificial light, and in Europe and North America the figure rises to 99 percent. A third of humanity can no longer see the Milky Way from where they live.

Light pollution is not simply a nuisance for astronomers. Research over the past two decades has linked artificial light at night to disruption in the behaviour of animals. Sea turtle hatchlings, which instinctively crawl toward the brightest horizon, are drawn inland toward coastal roads rather than to the sea. Migratory birds collide with illuminated buildings in such numbers that some cities, including Chicago and Toronto, now ask skyscraper owners to dim their lights during migration seasons. Insects are perhaps worst affected: a single streetlight can attract and exhaust thousands of moths in a night, with knock-on effects for the plants they pollinate.

Humans are not immune. Our internal body clocks evolved in a world of bright days and dark nights, and exposure to light in the evening suppresses the production of melatonin, a hormone that regulates sleep. Some studies have suggested links between night-time light exposure and a range of health problems, although researchers caution that most of this evidence is correlational and that the size of the effect remains uncertain.

The switch to LED street lighting has complicated the picture. LEDs use far less energy than the sodium lamps they replace, and local governments have adopted them enthusiastically to cut costs. However, the first generation of LEDs emitted large amounts of blue-rich white light, which scatters more widely in the atmosphere than the orange glow of older lamps. Satellite data published in 2017 indicated that the artificially lit area of the Earth's surface grew by around 2 percent a year between 2012 and 2016, partly, some argue, because cheaper lighting encouraged councils to install more of it.

Yet the problem is unusually easy to reverse. Unlike chemical pollution, light leaves no residue: switch it off and it is gone. The International Dark-Sky Association, founded in 1988 by two American astronomers, now certifies "dark sky places" that meet strict lighting standards. The first community to be recognised was Flagstaff, Arizona, which had introduced lighting laws as early as 1958 to protect the work of a nearby observatory. Today there are hundreds of certified places worldwide, from national parks to small islands such as Sark in the Channel Islands, which has no street lights at all.

Practical measures are straightforward: shielding fixtures so that light points downward, using warmer colours, and fitting timers or motion sensors. In a trial in one English county, switching off half of its streetlights between midnight and 5 a.m. saved over £1 million a year, and police found no evidence of an increase in crime. For advocates, the lesson is that darkness need not be sacrificed for safety, and that a starry sky could again become something ordinary.`,
  groups: [
    {
      from: 1,
      to: 7,
      instructions: "Do the following statements agree with the information given in the passage? Choose TRUE, FALSE or NOT GIVEN.",
      options: null,
      qs: [
        tf("More than four-fifths of the world's population live under light-polluted skies.", "TRUE", "“More than 80 percent of the world's population lives under skies polluted by artificial light.”"),
        tf("Chicago and Toronto have banned lighting on skyscrapers during bird migration.", "FALSE", "They “ask skyscraper owners to dim their lights”, which is not a ban."),
        tf("Moths are more harmed by light pollution than any other insect.", "NOT GIVEN", "Insects as a group are “perhaps worst affected”. Moths are not compared with other insects."),
        tf("Scientists have proven that night-time light causes serious illness in humans.", "FALSE", "The evidence is “correlational” and the effect size is “uncertain”."),
        tf("Early LED street lights produced light that spreads further in the atmosphere than older lamps.", "TRUE", "Blue-rich light “scatters more widely… than the orange glow of older lamps”."),
        tf("The International Dark-Sky Association was set up by astronomers.", "TRUE", "“Founded in 1988 by two American astronomers.”"),
        tf("Sark is planning to introduce street lighting.", "NOT GIVEN", "The passage only says Sark has no street lights. No plans are mentioned."),
      ],
    },
    {
      from: 8,
      to: 13,
      instructions: "Complete the summary below. Choose NO MORE THAN TWO WORDS from the passage for each answer.",
      options: null,
      qs: [
        gap("Unlike chemical pollution, light pollution leaves no ___ behind.", ["residue"]),
        gap("The first certified dark sky place was ___.", ["flagstaff", "flagstaff arizona", "flagstaff, arizona"]),
        gap("It passed lighting laws in 1958 to protect a nearby ___.", ["observatory"]),
        gap("Solutions include ___ fixtures so that light points downward.", ["shielding"]),
        gap("Councils can also fit timers or ___.", ["motion sensors"]),
        gap("A partial switch-off saved money with no rise in ___.", ["crime"]),
      ],
    },
  ],
});

const R2 = makePart(key, {
  id: "r2",
  section: "reading",
  order: 2,
  title: "Passage 2",
  instructions: "You should spend about 20 minutes on Questions 14–26.",
  audio_url: null,
  transcript: null,
  passage: `# Banking on Seeds

[A] Deep inside a mountain on the Norwegian archipelago of Svalbard, roughly 1,300 kilometres from the North Pole, lies a vault containing more than a million samples of seeds. Opened in 2008, the Svalbard Global Seed Vault is often described as a "doomsday" store, a backup of the world's crops in case of global catastrophe. Its location was chosen with care: the permafrost keeps the rock naturally cold, and the site sits 130 metres above sea level, high enough to remain dry even if the polar ice were to melt completely.

[B] The vault, however, is not the front line of seed conservation. That role falls to the roughly 1,700 genebanks around the world, operated by governments, universities and research institutes. These institutions store seeds, send them to plant breeders and regularly grow out samples to keep them viable. Svalbard acts only as a safety deposit box: each genebank keeps ownership of the seeds it sends, and only the depositor can withdraw them.

[C] That arrangement was put to the test for the first time in 2015. A major genebank near Aleppo, Syria, had been forced to abandon its facilities because of the conflict in the region. Its scientists, relocated to Lebanon and Morocco, requested the return of their duplicates from Svalbard in order to rebuild their collections. Within a few years they had regenerated the seeds and returned fresh samples to the vault, a demonstration that the system works as designed.

[D] Why does crop diversity matter so much? Over the past century, farmers have abandoned thousands of traditional varieties in favour of a small number of high-yielding ones. These modern varieties are productive but genetically similar, which makes them vulnerable: a single disease can sweep through an entire region's harvest. Older varieties and wild relatives of crops often carry genes for resistance to drought, heat or pests, traits that breeders increasingly need as the climate changes.

[E] Storing seeds is not as simple as putting them in a freezer. Seeds must first be dried to a moisture content of around 5 percent, then sealed in airtight foil packets and kept at −18°C. Under these conditions, many cereal seeds can survive for decades, and some for centuries. But not all plants cooperate. So-called "recalcitrant" seeds, including those of avocados, cocoa and many tropical trees, die if they are dried, and must instead be conserved as living plants or through costly techniques such as freezing tissue in liquid nitrogen.

[F] Critics point out that seed banks, however well run, freeze diversity in time. A variety stored in 1980 has not experienced the four decades of changing climate and evolving pests that it would have met in a farmer's field. For this reason, many conservationists argue that genebanks must be complemented by "in situ" conservation: supporting farmers who continue to grow and exchange traditional varieties, allowing those varieties to keep adapting.`,
  groups: [
    {
      from: 14,
      to: 19,
      instructions: "The passage has six paragraphs, A–F. Choose the correct heading for each paragraph from the list of headings.",
      options: roman(
        "A system tested by crisis",
        "The limits of a frozen collection",
        "Why location matters for a global backup",
        "The danger of genetic uniformity",
        "The real work happens elsewhere",
        "The cost of building a vault",
        "Technical challenges of preservation",
        "Farmers turning against seed banks",
      ),
      qs: [
        match("Paragraph A", "iii", "Permafrost and height above sea level: the reasons for the location."),
        match("Paragraph B", "v", "“The vault… is not the front line.” Genebanks do the daily work."),
        match("Paragraph C", "i", "The Syrian genebank was the first real test."),
        match("Paragraph D", "iv", "Modern varieties are “genetically similar, which makes them vulnerable”."),
        match("Paragraph E", "vii", "Drying, sealing, freezing and recalcitrant seeds."),
        match("Paragraph F", "ii", "Seed banks “freeze diversity in time”."),
      ],
    },
    {
      from: 20,
      to: 23,
      instructions: "Choose the correct letter, A, B, C or D.",
      options: null,
      qs: [
        mcq("Svalbard was chosen as a site partly because", ["it is close to major research centres", "it would stay dry if the polar ice melted", "it is owned by an international body", "its soil is unusually deep"], "B", "130 m above sea level, “high enough to remain dry”."),
        mcq("Who can withdraw seeds from the vault?", ["any national government", "the Norwegian authorities", "the genebank that deposited them", "any researcher with permission"], "C", "“Only the depositor can withdraw them.”"),
        mcq("The Syrian example shows that", ["the vault was poorly designed", "the backup system works as intended", "stored seeds lose viability quickly", "genebanks should avoid conflict zones"], "B", "“A demonstration that the system works as designed.”"),
        mcq("Modern crop varieties are described as", ["less productive than older ones", "genetically diverse", "vulnerable because they are similar", "resistant to drought"], "C", "“Productive but genetically similar, which makes them vulnerable.”"),
      ],
    },
    {
      from: 24,
      to: 26,
      instructions: "Complete the sentences. Choose NO MORE THAN TWO WORDS from the passage for each answer.",
      options: null,
      qs: [
        gap("Dried seeds are sealed in airtight ___ before freezing.", ["foil packets", "foil"]),
        gap("Seeds that die when dried are called ___ seeds.", ["recalcitrant"]),
        gap("Supporting farmers who grow traditional varieties is known as ___ conservation.", ["in situ", "in-situ"]),
      ],
    },
  ],
});

const R3 = makePart(key, {
  id: "r3",
  section: "reading",
  order: 3,
  title: "Passage 3",
  instructions: "You should spend about 20 minutes on Questions 27–40.",
  audio_url: null,
  transcript: null,
  passage: `# The Shape of a Wait

A frequently told story concerns an airport whose passengers complained about long waits at baggage reclaim. The airport hired more handlers, cutting the average wait to eight minutes, well within industry norms, yet the complaints continued. Analysts then noticed that passengers walked for about one minute from their gate to the carousel and then stood still for seven. The solution was not to speed up the bags but to park arriving planes further from the terminal and send luggage to the most distant carousel. Passengers now walked for six minutes and waited for two. Complaints fell almost to zero. To my mind, no example better shows that how a wait feels can matter more than how long it lasts.

The story illustrates a principle that researchers have spent decades documenting: the experience of waiting is only loosely related to its actual length. An influential 1985 essay by the management consultant David Maister set out a series of propositions. Occupied time feels shorter than unoccupied time, because when the mind has something to do it has less opportunity to monitor the clock. Anxiety makes waits seem longer; a customer who fears they have been forgotten, or that they are standing in the wrong queue, experiences every minute more acutely.

Uncertainty compounds the effect. A wait of known length can be planned around, so people can decide whether to read, make a call or simply relax. An open-ended wait denies them that choice. This is why digital displays showing the expected time to the next train have proved so popular, and why some theme parks are said to post wait times slightly longer than the real ones, so that visitors reach the front sooner than they expected and feel pleasantly surprised. Explanations matter too. A delay that comes with a reason is more readily accepted as reasonable than one that arrives in silence.

Fairness may be the most powerful factor of all. When a supermarket has a separate queue for every till, customers inevitably compare their progress with that of their neighbours, and anyone who chooses badly feels cheated. A single winding line feeding several counters removes the comparison. Although it often looks longer, it is generally perceived as fairer, and customers tend to prefer it once they have tried it.

Finally, the end of a wait carries disproportionate weight. Psychologists have found that people's memories of an experience are shaped heavily by how it concludes. A long wait that ends with fast, friendly service is remembered more positively than a shorter wait that ends in confusion.

None of these techniques is inherently dishonest. Giving people something to look at, explaining delays and organising queues fairly are acts of consideration. My concern is rather that they can become a substitute for genuine improvement. An organisation that relies only on mirrors, music and clever signage risks treating the symptom rather than the cause, and customers, sooner or later, notice the difference.`,
  groups: [
    {
      from: 27,
      to: 31,
      instructions: "Do the following statements agree with the views of the writer? Choose YES, NO or NOT GIVEN.",
      options: null,
      qs: [
        yn("The airport story shows that the experience of a wait can matter more than its length.", "YES", "“No example better shows that how a wait feels can matter more than how long it lasts.”"),
        yn("Hiring more baggage handlers solved the airport's problem.", "NO", "Waits fell to eight minutes “yet the complaints continued”."),
        yn("Maister's essay was ignored by businesses when it was first published.", "NOT GIVEN", "The essay is called influential. Its first reception is not described."),
        yn("Posting longer wait times than the real ones is a form of fraud.", "NO", "“None of these techniques is inherently dishonest.”"),
        yn("Customers generally prefer a single line serving several counters.", "YES", "“Customers tend to prefer it once they have tried it.”"),
      ],
    },
    {
      from: 32,
      to: 35,
      instructions: "Choose the correct letter, A, B, C or D.",
      options: null,
      qs: [
        mcq("People in separate supermarket queues become frustrated mainly because they", ["cannot see the till", "compare their progress with others", "are not told how long they will wait", "have to stand for a long time"], "B", "“Customers inevitably compare their progress with that of their neighbours.”"),
        mcq("What does the writer say about the end of a wait?", ["It has little effect on memory.", "It strongly shapes how the wait is remembered.", "It is when anxiety is highest.", "It should be made longer."], "B", "“The end of a wait carries disproportionate weight.”"),
        mcq("Some theme parks post longer wait times in order to", ["discourage visitors from queuing", "make visitors feel pleasantly surprised", "reduce staff costs", "meet legal requirements"], "B", "“So that visitors… feel pleasantly surprised.”"),
        mcq("The writer's main concern about queue design is that it", ["is expensive to introduce", "may replace real improvements", "is unfair to some customers", "lacks research support"], "B", "“They can become a substitute for genuine improvement.”"),
      ],
    },
    {
      from: 36,
      to: 40,
      instructions: "Complete each sentence with the correct ending, A–G.",
      options: opts(
        "because the mind has less chance to monitor the passing of time.",
        "because people fear they have been forgotten or are in the wrong place.",
        "because people cannot plan how to use the time.",
        "because it is remembered more positively.",
        "because staff are paid by the hour.",
        "because customers believe someone is to blame for the delay.",
        "because people are more likely to accept the delay as reasonable.",
      ),
      qs: [
        match("Occupied waits feel shorter", "A"),
        match("Anxious waits feel longer", "B"),
        match("Waits of unknown length feel longer", "C"),
        match("Delays that come with an explanation are easier to tolerate", "G"),
        match("A long wait that ends with fast, friendly service leaves a good impression", "D"),
      ],
    },
  ],
});

/* ───────────────────────────── WRITING ───────────────────────────── */

const W1 = makePart(key, {
  id: "w1",
  section: "writing",
  order: 1,
  title: "Task 1",
  instructions: "You should spend about 20 minutes on this task. Write at least 150 words.",
  audio_url: null,
  transcript: null,
  passage: `The line graph shows the percentage of commuters who cycled to work in four cities between 2000 and 2025.

Summarise the information by selecting and reporting the main features, and make comparisons where relevant.

\`\`\`chart
{"title":"Commuters cycling to work (%)","unit":"%","x":["2000","2005","2010","2015","2020","2025"],"series":[{"name":"Amsterdam","values":[38,40,41,44,47,49]},{"name":"Copenhagen","values":[30,33,37,41,45,46]},{"name":"London","values":[2,3,4,5,7,8]},{"name":"Melbourne","values":[1,2,4,3,3,4]}],"note":"Illustrative data"}
\`\`\``,
  groups: [
    {
      from: 1,
      to: 1,
      instructions: "Write at least 150 words.",
      options: null,
      qs: [{ qtype: "essay", prompt: "Summarise the line graph.", answer: "", min_words: 150 }],
    },
  ],
});

const W2 = makePart(key, {
  id: "w2",
  section: "writing",
  order: 2,
  title: "Task 2",
  instructions: "You should spend about 40 minutes on this task. Write at least 250 words.",
  audio_url: null,
  transcript: null,
  passage: `Write about the following topic:

**Some people believe that university education should be free for every student. Others think that students should pay for their own tuition because they benefit personally.**

Discuss both these views and give your own opinion.

Give reasons for your answer and include any relevant examples from your own knowledge or experience.`,
  groups: [
    {
      from: 2,
      to: 2,
      instructions: "Write at least 250 words.",
      options: null,
      qs: [{ qtype: "essay", prompt: "Discuss both views and give your opinion.", answer: "", min_words: 250 }],
    },
  ],
});

/* ───────────────────────────── SPEAKING ───────────────────────────── */

const sp = (prompt: string) => ({ qtype: "speaking" as const, prompt, answer: "" });

const S1 = makePart(key, {
  id: "s1",
  section: "speaking",
  order: 1,
  title: "Part 1",
  instructions: "The examiner asks you about yourself and familiar topics. Answer each question in 20 to 30 seconds.",
  passage: null,
  audio_url: null,
  transcript: null,
  groups: [
    {
      from: 1,
      to: 5,
      instructions: "Introduction and interview",
      options: null,
      qs: [
        sp("Do you work or are you a student?"),
        sp("What do you like most about the area where you live?"),
        sp("How often do you listen to music?"),
        sp("Has the kind of music you like changed since you were a child?"),
        sp("Do you think it's important for children to learn a musical instrument?"),
      ],
    },
  ],
});

const S2 = makePart(key, {
  id: "s2",
  section: "speaking",
  order: 2,
  title: "Part 2",
  instructions: "You have one minute to prepare, then speak for one to two minutes.",
  passage: `## Describe a skill that took you a long time to learn.

You should say:

- what the skill is
- when and how you started learning it
- what made it difficult

and explain how you feel about this skill now.`,
  audio_url: null,
  transcript: null,
  groups: [
    {
      from: 6,
      to: 6,
      instructions: "Individual long turn",
      options: null,
      qs: [sp("Describe a skill that took you a long time to learn.")],
    },
  ],
});

const S3 = makePart(key, {
  id: "s3",
  section: "speaking",
  order: 3,
  title: "Part 3",
  instructions: "A discussion of more abstract ideas linked to Part 2. Aim for 40 to 60 seconds per answer.",
  passage: null,
  audio_url: null,
  transcript: null,
  groups: [
    {
      from: 7,
      to: 10,
      instructions: "Two-way discussion",
      options: null,
      qs: [
        sp("Which skills do you think schools should teach that they don't teach now?"),
        sp("Is it better to learn a skill from a teacher or from online videos? Why?"),
        sp("Why do some adults find it harder to learn new skills than children?"),
        sp("How might the skills people need for work change in the next twenty years?"),
      ],
    },
  ],
});

export const test: ExamTest = {
  id: "ielts-academic-1",
  exam_id: "ielts",
  title: "IELTS Academic Mock 1",
  kind: "mock",
  tier: "free",
  duration_minutes: 30 + 60 + 60 + 14,
  parts: [L1, L2, L3, L4, R1, R2, R3, W1, W2, S1, S2, S3],
};
