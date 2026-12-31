"""Prepared v5 art expansion; importing this module does not change an active run.

All v4 rows are retained verbatim. The additions are authored scene briefs, not
copies of reference artwork, style/size variants, or newly split benchmark rows.
The unchanged v4 benchmark still tests shared domains rather than domain OOD.
"""
from __future__ import annotations

from collections import Counter
from copy import deepcopy
import hashlib
import json
import re

from . import broad_prompts as base


VERSION = "v5"
V4_HELDOUT_SHA256 = "326d5cb6ca519d19ccda68b06f4787fecfd93fa36c01098ac418543b519c1bc4"
STYLE = (
    "Make a simple, airy outline sketch for a literary technology blog. Use clean, slightly "
    "imperfect thin contours, open unshaded interiors, and a few defining internal lines. "
    "Leave generous blank cream paper in a normal full-size composition. Keep subjects "
    "recognizable and supporting scenery economical. Avoid engraving, crosshatching, "
    "stipple, realistic textures and elaborate shading."
)

# Each entry changes the depicted situation, action, or subject matter. A shared
# drawing treatment does not multiply one scene into several training examples.
ADDITIONS = {
    "hogwarts": [
        "Draw a Hogwarts staircase changing its alignment while two students wait on a broad landing, their trunks set down beside them, with the separated flight turning across the open stairwell and portraits watching from the walls.",
        "Draw a charms lesson at Hogwarts in which students guide feathers above their desks, with one feather circling a lamp, another resting on a notebook, and the teacher demonstrating a measured wand movement at the front.",
        "Draw a Hogwarts transfiguration demonstration with a tortoise halfway transformed into a patterned teapot, its shell becoming the lid, while students compare careful sketches around a square classroom table.",
        "Draw the Hogwarts hospital wing during visiting hour, with a recovering student sitting up against pillows, friends arranging handmade cards on a bedside cabinet, and neatly folded screens between the beds.",
        "Draw a Hogwarts trophy room caretaker opening a tall glass cabinet, with engraved cups at different heights, a polishing cloth over one shoulder, and a reflected student inspecting the cabinet's ornate lock plate.",
        "Draw a rain-soaked arrival in the Hogwarts entrance hall, with students hanging dripping cloaks on pegs, muddy boots near a mat, and a prefect offering dry towels beneath the stone staircase.",
        "Draw a tapestry repair room at Hogwarts where an embroidered dragon keeps moving away from the needle, with the patient repairer holding an embroidery hoop, spools on a stool, and loose fabric draped over a frame.",
        "Draw the Hogwarts lost-property room with a caretaker sorting enchanted belongings: gloves waving from a basket, a hat hovering above a peg, and a pair of boots walking slowly around a trunk.",
        "Draw Hogwarts students skating on a frozen pond beside the grounds, one learning with support from a friend, scarves trailing in different directions, and discarded shoes and a flask on a low bank.",
        "Draw a Hogwarts carriage arriving at the gates, with a visible thestral lowering its head while a student secures a traveling case, iron gateposts behind them, and wheel tracks curving across gravel.",
        "Draw a creature-care lesson near Hogwarts in which a student brushes a resting hippogriff's shoulder, another holds a bucket of grooming tools, and the creature's folded wings and tether-free paddock remain clearly visible.",
        "Draw Hogwarts students coaxing a niffler out of a pile of lost brass buttons, with open hands offering a shiny spoon, an overturned sewing basket, and the creature's pouch bulging comically.",
        "Draw the inside of the Hogwarts clock tower during an inspection, with enormous interlocking gears, a student holding a lantern on a maintenance platform, and daylight filtering through the back of the clock face.",
        "Draw a Hogwarts divination class gathering around a low table of tea cups, with one student turning a cup toward a classmate, scattered tea leaves visible on a saucer, cushions, and bead curtains framing the room.",
        "Draw a repair session for enchanted chess pieces at Hogwarts, with a wooden knight holding its detached plume, a student applying glue, and other pieces waiting in an orderly line beside a box of spare parts.",
        "Draw a Hogwarts dueling club practicing footwork without casting spells, with two students mirroring stances on a marked practice mat, wands lowered, and an instructor correcting the spacing between their feet.",
        "Draw a Hogwarts post-sorting table where folded parchment birds deliver letters into labeled wooden cubbies, with a student catching one escaping envelope and a basket of undelivered parcels beneath the table.",
        "Draw two Hogwarts students exploring an old passage beneath tree roots, one holding a lantern and the other reading a hand-drawn route sketch, with damp stone ribs and roots crossing the tunnel ceiling.",
        "Draw a Hogwarts stone gargoyle shaking rain from its wings above a drainage spout, with water splashing into a narrow channel and a passing student holding a cloak over a stack of books.",
        "Draw a Hogwarts laundry room where folded sheets float from a steaming wash tub to open shelves, with a worker guiding one tangled sheet and baskets sorted beneath exposed wooden beams.",
        "Draw a Hogwarts robe-fitting room with a student standing on a low platform, measuring ribbons floating around the hem, a tailor pinning a sleeve, and spare robes hanging behind a folding screen.",
        "Draw a candle-making workshop at Hogwarts where students shape wax around suspended wicks, with fresh candles hovering over a cooling tray and a teacher catching a crooked one before it reaches the shelf.",
        "Draw a Hogwarts portrait painter trying to finish a sitter who has stepped halfway out of the canvas, with an easel, a stool turned sideways, brushes in a jar, and the painted background still visible behind the figure.",
        "Draw Hogwarts students preparing a paper-lantern procession, with one folding a dragon-shaped lantern, another testing a fish-shaped lantern that floats above the table, and finished forms hanging from a low beam.",
        "Draw a Hogwarts club noticeboard being rearranged by students, with readable headings CLUBS and THIS WEEK, paper notices lifting their corners, a box of pins, and one notice politely making room for another.",
        "Draw a Hogwarts caretaker checking a stone culvert beneath the grounds, with a lantern hung above the water, a wooden rake gathering fallen leaves at the grate, and the castle wall rising behind the bank.",
        "Draw a magical-creature feeding session near Hogwarts with translucent snails on broad leaves, students observing through hand lenses, a basket of fresh greens, and a shallow pond reflecting overhanging branches.",
        "Draw a first flying lesson on a level lawn at Hogwarts, with an instructor steadying one beginner's broom just above the grass, other students waiting beside grounded brooms, and practice markers forming a gentle curve.",
        "Draw a Hogwarts pottery room where an enchanted wheel turns while a student shapes a bowl, with finished cups on drying boards, a damp apron, and a lump of clay trying to crawl out of its bucket.",
        "Draw a Hogwarts student carefully returning a fallen nest to a forked tree, with a friend supporting the ladder, worried birds on a nearby branch, and a satchel resting among exposed roots.",
        "Draw a Hogwarts classroom after a paper-folding charm has gone awry, with folded rabbits hopping between desks, a teacher gathering them into a basket, and students laughing while rescuing their notebooks.",
        "Draw a Hogwarts caretaker sharing lunch with an old suit of armor that has pulled up a chair, with a sandwich box, an empty plate offered to the armor, and gardening tools resting against a service doorway.",
    ],
    "books": [
        "Draw a parent reading a picture book to children seated on a woven rug, with one child pointing at an illustration, a cloth puppet resting in the parent's lap, and a low shelf of well-used books nearby.",
        "Draw a reader tracing the raised dots of a Braille volume with both hands, the book supported on a sloping stand, with a tactile bookmark, a closed cane beside the chair, and soft window light across the page.",
        "Draw a bookmobile stopped along a rural lane, its side door open to reveal shelves, with a librarian handing a book to a cyclist and a farmhouse visible beyond the hedgerow.",
        "Draw a library card catalogue with several drawers pulled open at different depths, a reader comparing two index cards, a wooden step stool, and brass label holders catching the light.",
        "Draw a book designer combing a marbling bath to make endpapers, with a suspended drying sheet, a tray of floating ink patterns, a comb lifted in one hand, and finished book covers stacked safely aside.",
        "Draw a fore-edge painter fanning the pages of a clamped book to paint an original orchard scene, with fine brushes, a water dish, and the book's closed covers angled away from the work.",
        "Draw a long accordion book unfolded across a dining table, its connected pages showing the changing rooms of an imagined house, with the maker adding a final doorway and spare folded paper at one end.",
        "Draw a reader in a garden hammock with a paperback resting on their knees, one foot brushing the grass, a dog asleep underneath, and dappled leaves casting uneven shadows across the fabric.",
        "Draw a reading group discussing a novel around a kitchen table, with one person referring to a marked page, another taking notes, a bowl of fruit in the center, and jackets hung over chair backs.",
        "Draw a bookshop packing mail orders on a broad table, with open cardboard sleeves, books wrapped in plain paper, a roll of string, handwritten address cards, and one finished parcel ready for collection.",
        "Draw water-damaged books standing partly open to dry after a household leak, with absorbent sheets between selected pages, a fan at a distance, and a reader carefully supporting a warped cover.",
        "Draw a newspaper archive reader at a tall angled stand, turning an oversized bound volume with both hands, with storage drawers beneath the stand and other bound years arranged along the wall.",
        "Draw a historical wooden reading wheel holding several open reference books at once, with a seated reader turning its side handle and a notebook positioned on a separate narrow lectern.",
        "Draw a passenger reading on an overnight train berth, with a paperback held beneath a shaded reading lamp, luggage secured above, and the curtain tied back from the corridor.",
        "Draw a village book delivery traveling by donkey along a dusty path, with balanced book panniers, a handler checking a delivery list, and children approaching from a school gate.",
        "Draw a handmade-paper workshop preparing sheets for a journal, with pulp settling in a mesh screen, wet sheets being lifted onto felt, a screw press, and finished paper hanging in loose rows.",
        "Draw a storyteller unrolling a painted story scroll for an audience in a community room, with the scroll supported on a wooden frame, illustrated landscapes moving past, and listeners leaning forward on benches.",
        "Draw a reader in a laundromat with a novel open over a laundry basket, socks waiting to be folded, round washer doors reflecting the room, and a child watching clothes tumble beside them.",
        "Draw an audiobook narrator at a recording desk with a marked script, a microphone on a flexible arm, a cup of water, and silent gestures from an engineer beyond the studio window.",
        "Draw a comic reader spreading an original wordless comic across a floor, following a sequence about a lost umbrella, with loose pencils, an eraser, and a pet cat stepping around the paper edges.",
        "Draw a public library's seed-exchange cabinet beside gardening books, with visitors choosing paper seed envelopes, a bowl of dried pods, and simple labels BEANS and HERBS on the shallow drawers.",
        "Draw a mountain hiker sheltering inside a stone bothy with a travel memoir, boots drying near the doorway, a folded sleeping bag, and a cooking pot placed on an unlit stove.",
        "Draw a bookish wedding guest table where visitors leave notes inside blank handmade volumes, with ribbon bookmarks, fountain pens, a vase of grasses, and an open doorway to the celebration beyond.",
        "Draw an elderly reader teaching a child to repair a loose bookmark ribbon, with the book supported on a cushion, a needle threaded with ribbon, and the child's hands carefully holding the ribbon end.",
        "Draw a library reservation shelf with books waiting in paper bands, a visitor matching a collection slip to a band, a basket for returned slips, and the service bell set to one side.",
        "Draw a rooftop reading break among drying laundry, with a reader seated on a low stool, an open book balanced on a crate, clothespins in a tin, and neighboring chimneys beyond the parapet.",
        "Draw a family opening a trunk of inherited books, with handwritten dedications visible as short invented notes, pressed leaves slipping from one volume, and different generations examining the discoveries together.",
        "Draw a pair of readers sharing an umbrella over a book while waiting at a bus stop, with rain falling beyond the shelter edge, a shopping bag at their feet, and the timetable behind them.",
        "Draw a school librarian building a book display about the sea, with an open shipping journal, a shell, a folded paper fish, and books arranged at different angles on stepped wooden supports.",
        "Draw a typesetter checking a printed proof through a magnifier, with the original hand lettering pinned above, a roller resting in its cradle, and one newly printed page drying flat on the bench.",
        "Draw a reading room opening onto an enclosed orange grove, with a reader carrying a book toward a shaded bench, fallen oranges on the gravel, and open shutters casting stripes across the doorway.",
        "Draw a bookseller finding a child's lost drawing tucked inside a returned book, holding the paper beside the open volume, with a return envelope, a pencil cup, and a curious customer across the counter.",
    ],
    "cafes": [
        "Draw a cafe chess afternoon with two players concentrating across a worn board, cups kept beyond the playing area, another patron watching from a neighboring table, and coats hanging beneath a wall clock.",
        "Draw a barista pouring a leaf pattern into a wide coffee cup, with the pitcher tilted just above the surface, one hand steadying the cup, and clean cups waiting along the edge of the worktop.",
        "Draw a cafe tasting session with several labeled cups arranged in an arc, participants taking aroma notes, rinsing glasses between places, and a host explaining a jar of freshly ground beans.",
        "Draw a coffee stall beside a morning fish market, with a vendor passing a cup over a tiled counter, rolled-up shutters, empty delivery crates, and workers pausing with baskets at their feet.",
        "Draw a cafe inside a former watermill, with a stationary wheel visible through an interior window, heavy timber beams, tables fitted around old millstones, and a server carrying a pot through the aisle.",
        "Draw a ceramics cafe where customers decorate cups at long workbenches, with brushes in water jars, a tray of biscuit-fired mugs, coffee served on a separate ledge, and finished pottery displayed above.",
        "Draw a repair cafe gathering around a dismantled table fan, with a volunteer explaining the loose part, screws sorted in a dish, coffee cups set aside, and other repair projects waiting on shelves.",
        "Draw a knitting circle in a cafe with yarn moving from baskets to half-finished scarves, a shared pot of tea, varied hand positions, and one participant untangling a strand beneath the table.",
        "Draw a record-shop cafe with a customer browsing album sleeves while a barista sets down two cups, a turntable behind the counter, headphones on a hook, and plain original sleeve artwork without familiar logos.",
        "Draw a traditional coffee preparation scene with a clay jebena, cups arranged on a low tray, beans roasting in a shallow pan, and a host lifting the pot while guests sit nearby.",
        "Draw a Vietnamese coffee service with a metal phin dripping above a glass of condensed milk, a separate glass of ice, a spoon on a saucer, and a cafe doorway opening onto parked scooters.",
        "Draw a cafe worker moving a long-handled cezve through a heated sand tray, with several cups waiting on a brass platter, a jar of beans, and shelves of patterned serving vessels behind.",
        "Draw a cafe baker shaping laminated dough before opening, with folded dough on a floured bench, a rolling pin, a tray of unbaked pastries, and the dining room still visible through a service hatch.",
        "Draw a cold-brew coffee apparatus built from stacked glass chambers, with drops falling through a valve, a server collecting liquid below, and a cafe worker inspecting the flow beside a tall shelving unit.",
        "Draw a cafe delivery team packing reusable cups into a bicycle carrier, with lids checked on the counter, a folded route sheet, insulated bags, and the delivery bicycle waiting inside the open front door.",
        "Draw a cafe renovation meeting with paint and tile samples spread beside coffee cups, the owner comparing two chair designs, a rolled floor plan, and uncovered floorboards receding toward the old counter.",
        "Draw a farm cafe serving breakfast beside an orchard packing shed, with bread in a basket, jars of preserves, an apron hung on a chair, and workers carrying empty fruit boxes past the open wall.",
        "Draw an airport cafe seen from a low table where a traveler is tying a shoe, with a carry-on bag, coffee and a sandwich, broad windows, and aircraft service vehicles moving outside.",
        "Draw a cafe hosting a terrarium workshop, with glass vessels, spoonfuls of gravel, plants awaiting placement, cups on a separate sideboard, and a teacher showing how to arrange the layers.",
        "Draw a cafe tucked into a theater foyer, with a cloakroom window, a curved ticket counter, patrons sharing a pot of tea before the doors open, and theatrical masks displayed above an arch.",
        "Draw a cat cafe during a quiet feeding break, with cats gathering around bowls on a washable mat, a server watching from behind the counter, and coffee tables separated from the feeding area.",
        "Draw a cafe customer sketching another patron's dog with permission, the dog sitting beside its owner, a sketchbook propped on the table, coffee cooling nearby, and a rolled leash kept clear of the aisle.",
        "Draw an ice-cream and coffee bar with an attendant shaving chocolate over an affogato, glass dessert dishes on the counter, an espresso cup beside the scoop, and a family deciding at the display case.",
        "Draw a cafe in an old brick fire station with the wide vehicle doorway left open, an empty brass pole preserved behind a railing, tables beneath high beams, and bicycles parked in the forecourt.",
        "Draw a cafe's community jigsaw table with several patrons working on an original woodland puzzle, sorted pieces in shallow trays, drinks on a side table, and one visitor holding a possible missing corner.",
        "Draw a coffee cart serving gardeners at an allotment gate, with muddy boots, watering cans, a handwritten OPEN card, and a gardener balancing a tray of seedlings while receiving a cup.",
        "Draw a cafe hosting a quiet language exchange, with partners pointing to picture cards across a table, a notebook of short invented phrases, empty cups, and a host placing a fresh water pitcher between them.",
        "Draw a cafe beneath a public swimming pool's spectator gallery, with swimmers' towels folded on chairs, goggles beside a sandwich, high windows, and the pool visible through a glazed partition.",
        "Draw a cafe owner weighing a new delivery of loose-leaf tea, with tins opened at different heights, a scoop above a balance, sample leaves on paper, and customers choosing from a tasting tray.",
        "Draw a coffee break inside a working pottery kiln yard, with workers seated on stacked timber, cups on an upturned crate, shelves of cooling pots, and the brick kiln standing beyond the gathering.",
        "Draw a cafe charity bake exchange with neighbors trading homemade cakes, handwritten ingredient cards on simple stands, empty cake carriers beneath a table, and a server cutting a shared loaf into slices.",
        "Draw a cafe host laying out a children's drawing session, with clean paper, jars of pencils, washable table coverings, cups on an adult-height counter, and the first family hanging coats near the door.",
    ],
    "animals": [
        "Draw a giraffe bending its neck to browse an acacia branch, with its lips reaching between thorns, another branch crossing the foreground, and the patterned body partly framed by the tree trunk.",
        "Draw an elephant using its trunk to spray water over its shoulder, with droplets following a broad arc, creased skin catching the light, and a calf standing beside its foreleg on the riverbank.",
        "Draw a pangolin opening a termite mound with its foreclaws, its overlapping scales following the curve of its back, a long tail braced on the ground, and broken earth gathered beneath the opening.",
        "Draw an armadillo emerging from a burrow at the foot of a scrubby bank, with its segmented armor, digging claws, loose soil, and grasses bending over the entrance.",
        "Draw a harbor seal rolling onto its side on a sandbar, one flipper raised, whiskers pointing toward a nearby gull, and shallow channels of water cutting through the exposed sand.",
        "Draw a humpback whale surfacing beside a broad swell, with the arched back and dorsal fin breaking the water, a fading breath plume, and distant seabirds establishing the immense scale.",
        "Draw a dolphin swimming just beneath a clear breaking wave, its body visible through the curved wall of water, with a companion farther back and foam trailing along the wave's crest.",
        "Draw an octopus opening a shell among tide-pool stones, with several arms anchoring to rock, suckers visible on an upward-curving arm, and submerged seaweed moving around its body.",
        "Draw a cuttlefish hovering above a sandy seabed, its fin skirt rippling around the body, two tentacles extended toward a shrimp, and subtle texture changes across its mantle.",
        "Draw leafcutter ants carrying uneven leaf fragments along a fallen twig, with one ant negotiating a gap, others passing in the opposite direction, and the larger leaf overhead establishing their scale.",
        "Draw a dragonfly emerging from its old nymph skin on a reed stem, with soft wings unfolding above the empty casing, water below, and a second reed crossing behind without hiding the insect.",
        "Draw an orb-weaver spider repairing a rain-damaged web between garden stems, with one leg pulling a strand taut, droplets hanging from intact threads, and a torn opening remaining visible nearby.",
        "Draw a bumblebee pushing into a clover flower, its pollen baskets visible on the hind legs, the blossom tilted under its weight, and several unopened flower heads around it.",
        "Draw a red panda descending a mossy tree trunk headfirst, using its forepaws to grip the bark, with its ringed tail stretched upward and dense bamboo leaves beyond the trunk.",
        "Draw a badger carrying dry grass toward the entrance of its sett, with bedding held in its mouth, its striped face unobscured, and several well-worn paths converging beneath a hedge.",
        "Draw a stoat stretching between two roots to inspect a hollow, with a long low body, alert ears, a dark tail tip, and curled leaves gathered against the roots.",
        "Draw a porcupine backing carefully through a narrow gap in brush, with quills raised along its shoulders, one paw stepping over a root, and the branches parting around its body.",
        "Draw capybaras resting on a grassy riverbank while a bird picks through one animal's fur, with different resting poses, rounded muzzles, and the waterline curving behind the group.",
        "Draw a macaque washing a piece of fruit at a shallow pool, with one hand steadying the fruit, the other braced on a rock, and concentric ripples spreading from its fingers.",
        "Draw a fruit bat hanging beneath a broad leaf, its wings partly wrapped around its body, one eye visible, and rainwater collecting along the pointed leaf edge above it.",
        "Draw a platypus diving beside submerged roots, with its bill close to the gravel bed, webbed feet spread during the stroke, and air bubbles trailing upward to the surface.",
        "Draw a kangaroo pausing with a joey peering from its pouch, the adult's forepaws relaxed, a long tail supporting its posture, and dry grasses bending around its feet.",
        "Draw a wombat pushing through tussock grass at the edge of a burrow, with its broad nose lowered, powerful shoulders parting the stems, and fresh tracks impressed in sandy soil.",
        "Draw a puffin bringing a line of small fish to a cliffside burrow, with wings just folding after landing, short sturdy legs on the turf, and the burrow opening behind its shoulder.",
        "Draw a pelican settling onto a wooden piling, wings spread to slow its arrival, webbed feet reaching forward, and a folded fishing net hanging from an adjacent post.",
        "Draw a toucan reaching sideways for fruit on a flexible branch, its large bill aligned with the fruit, toes gripping the bark, and layered tropical leaves framing the space around its head.",
        "Draw a woodpecker bracing its tail against a tree trunk while inspecting a freshly opened cavity, with wood chips caught below, strong feet gripping the bark, and a raised crest visible in profile.",
        "Draw a flamingo feeding with its bill inverted in shallow water, one leg stepping forward, its curved neck reflected in the surface, and ripples breaking the reflection around its feet.",
        "Draw a penguin offering a pebble to its mate beside an unfinished nest, with the receiving bird leaning forward, other pebbles scattered across the shore, and the sea visible beyond the colony.",
        "Draw an iguana warming itself on a broad fallen limb, its dewlap partly extended, long toes resting along the bark, and a serrated ridge following the curve of its spine.",
        "Draw an axolotl walking over rounded stones in a planted aquarium, with feathery external gills, four clearly separated limbs, a soft fin along its tail, and roots suspended in the water above.",
        "Draw a garden snail crossing the lip of a broken flowerpot, with eyestalks extended, its muscular foot following the ceramic curve, a spiral shell tilted upward, and a glistening trail behind it.",
    ],
    "flowers": [
        "Draw snowdrops emerging through last year's beech leaves, their bowed flowers hanging beneath arched stems, fresh green tips between the leaf litter, and a discarded seed husk beside the nearest bloom.",
        "Draw a wisteria canopy over an outdoor dining table, with hanging flower clusters, twisted woody stems, empty plates after lunch, and irregular patches of light reaching the chairs below.",
        "Draw crocuses opening around the edge of a gravel path, one bee landing on a cup-shaped bloom, narrow striped leaves between the stones, and melting frost in the shaded ground nearby.",
        "Draw a gardener lifting a hellebore flower to inspect its downward-facing center, with the plant still rooted in a shaded bed, leathery leaves, a hand trowel, and a kneeling pad beside it.",
        "Draw lily-of-the-valley gathered in a shallow basket, with curved stems of hanging bells, broad leaves crossing the basket rim, a damp cloth beneath the stems, and one loose sprig on the table.",
        "Draw a gardener tying delphinium stems to slender supports, with tall flower spires at different stages, soft garden twine looped between fingers, and lower leaves spreading around the stakes.",
        "Draw wood anemones surrounding the base of a fallen woodland sign, with open flowers turned toward a gap in the canopy, deeply divided leaves, moss on the signpost, and an ant crossing the lettering.",
        "Draw nasturtiums spilling from a bicycle's wicker basket, with rounded leaves, flared blossoms and curling stems, while the bicycle leans against a textured wall beside an open garden gate.",
        "Draw a fritillary growing among spring grass, with one nodding checkered bloom seen from the side, another opened enough to reveal its interior, and slender leaves curving beside the stems.",
        "Draw hollyhocks growing beside a disused doorway, their tall flowering stalks interrupting the peeling paint, seed capsules below the blossoms, and the door handle partly hidden among broad leaves.",
        "Draw hydrangea cuttings being prepared beside a wheelbarrow, with mature flower heads on the parent shrub, labeled pots on a plank, pruning shears, and a gardener selecting a leafy stem.",
        "Draw potted chrysanthemums being arranged along the steps of a neighborhood shop, with tightly packed flower heads at different heights, watering rings on the stone, and the shopkeeper turning one pot toward the street.",
        "Draw a gardener collecting zinnia seeds from dried heads into paper envelopes, with living blossoms behind the work area, a tray for sorting seeds, and a cloth bag hanging from the chair.",
        "Draw calendula flowers spread over mesh drying racks in an airy shed, with freshly gathered blooms in a basket below, empty stems on a cloth, and sunlight crossing the open slats of the wall.",
        "Draw a hibiscus branch bending over a woven porch mat, with an open flower, a curled fallen blossom, serrated leaves, and a water pitcher catching fragments of the foliage in its reflection.",
        "Draw borage growing beside a kitchen garden path, with star-shaped flowers, bristly stems, bees visiting separate blooms, and a pair of gardening gloves resting on the border stones.",
        "Draw sweet peas being gathered from a row of string supports, with a gardener carrying a shallow trug, winding tendrils around the cords, and blossoms rising above the surrounding vegetable leaves.",
        "Draw young ranunculus plants being transferred from a divided nursery tray into a garden bed, with a gardener supporting the root ball, layered flowers on established plants nearby, and loose soil on the trowel.",
        "Draw a goldfinch balancing on an echinacea seed head, with the central cone partly picked apart, faded petals hanging below, other seed heads at different heights, and a clear view of the bird's grip.",
        "Draw allium flower spheres above a low garden border, with one head broken into visible individual florets, a winding brick path beyond, and long leaves curling toward the soil.",
        "Draw bougainvillea spilling over an outdoor staircase beside a pottery studio, with papery bracts, irregular branch shadows, clay pots on the steps, and a worker carrying an empty tray through the doorway.",
        "Draw a trillium plant on a damp woodland bank, with three broad leaves, a three-petaled flower, a developing bud nearby, and a fallen twig separating it from patches of moss.",
        "Draw an amaryllis bulb growing in a clear support vase, with roots suspended in water below, two flowering stalks above, a loose outer bulb skin, and daylight passing through the glass onto the table.",
        "Draw nerines blooming beside weathered brick steps, with narrow curling petals, leafless flower stems, emerging strap-like leaves at the base, and a few fallen blossoms collected in the stair corner.",
        "Draw camellia blossoms floating in a stone birdbath beneath the shrub, with fresh flowers still attached overhead, glossy leaves around the basin, and a bird standing on the rim to inspect the water.",
        "Draw a hanging hoya beside an apartment kitchen window, with waxy star-cluster flowers, thick paired leaves, a trailing vine curling around its suspension cord, and ordinary dishes drying below.",
        "Draw sea thrift growing in sandy pockets beside a weathered beach fence, with rounded flower clusters on slender stalks, dense grassy cushions below, and windblown shell fragments caught near the posts.",
        "Draw a flower seller wrapping a protea bloom in plain paper, its layered bracts and textured center clearly visible, with additional stems in a metal bucket and folded wrapping sheets beside the hands.",
        "Draw a bird-of-paradise plant outside an artist's studio, with angular blossoms rising above broad torn-edged leaves, a broom against the wall, and the studio door open onto a sunlit workroom.",
        "Draw lupins growing beside a lakeside footpath, their tall flower spikes at varied angles, palmate leaves holding drops of water, and a bench beyond the plants facing the open water.",
        "Draw cosmos bending beneath a garden clothesline, with delicate divided foliage, open flowers on long stems, sheets lifting in the breeze, and a laundry basket on the grass.",
        "Draw forget-me-nots filling the cracks around an old watering trough, with clusters of five-petaled blooms, rounded stones below the overflow, and a gardener's boot paused carefully beside the flowers.",
    ],
    "desk_setups": [
        "Draw a watchmaker's bench during a repair, with the maker leaning over a movement held in a vise, shallow trays for screws, a loupe, precision tools, and the watch case waiting beside a covered parts dish.",
        "Draw a jeweler's workbench with a necklace being threaded over a velvet board, beads sorted into shallow bowls, pliers, a measuring strip, and a half-open drawer of findings beneath the work surface.",
        "Draw a costume designer's table with fabric swatches pinned to original garment sketches, a dress form at the side, pattern pieces weighted flat, and a pair of scissors resting across an unused strip of cloth.",
        "Draw a shoemaker's bench with a leather upper fitted over a wooden last, waxed thread, an awl, worn hand tools, and a second finished shoe positioned beneath the task lamp.",
        "Draw a ceramicist's glaze-testing desk with labeled sample tiles hanging from a board, notebooks of invented trial names, closed glaze jars, a balance, and several unglazed cups waiting on a wooden tray.",
        "Draw a stained-glass designer's bench with an original leaf pattern beneath transparent glass pieces, a cutting tool, copper foil, protective glasses, and a partly assembled panel standing safely in a rack.",
        "Draw a weaver's planning table beside a floor loom, with yarn cones, woven sample strips, squared pattern paper, a shuttle, and a broad warp stretched across the loom in the background.",
        "Draw an animator's desk with a lit drawing surface, a stack of original walking-character frames clipped at the top, a flipbook in one hand, pencils of different lengths, and a reference mirror beside the lamp.",
        "Draw a language learner's home desk with picture flashcards, a notebook of short original example phrases, a recording headset, dictionaries marked with tabs, and a calendar showing a few practice sessions.",
        "Draw a film editor's desk with a timeline of abstract colored blocks rendered as labeled ink patterns, a control dial, headphones, index cards for an original garden documentary, and a closed camera bag below.",
        "Draw a sound recordist's desk with a portable recorder, coiled cables, a field microphone in its shock mount, notes about wind and bird calls, and headphones resting on a folded carrying pouch.",
        "Draw a garden designer's table with a planting plan, seed catalogues, leaf samples, a model path made from pebbles, and colored pencils identified by plain labels rather than relying on color alone.",
        "Draw a Braille transcriber's desk with a mechanical Braille writer, an embossed sheet emerging from it, reference pages on a sloping stand, a tactile ruler, and neatly stacked finished pages.",
        "Draw an accessible home workstation with an articulated tablet mount, a mouth-held stylus in its resting clip, a low control switch, an adjustable chair, and clear space beneath the broad work surface.",
        "Draw a student's temporary study space at the family dining table after dinner, with exercise books, a calculator, a school bag, a bowl being carried away, and a parent setting down a clean glass of water.",
        "Draw a robotics workbench where a tabletop gripper is being positioned around a wooden block, with the arm secured to a base, adjustment tools, a laptop, and cables gathered away from the moving joints.",
        "Draw a photographer's darkroom workbench with an enlarger, negative strips hanging from clips, three processing trays, tongs resting across a tray edge, and an original architectural print appearing in the final tray.",
        "Draw a woodworker's bench with a drawer corner being fitted by hand, visible dovetail joints, a marking gauge, curled plane shavings, and clamps holding a second piece along the bench edge.",
        "Draw a luthier's workbench with an unfinished violin body held in a padded cradle, fine wood shavings, curved templates, a carving tool, and the separate neck resting on a folded cloth.",
        "Draw a quilt maker's cutting table with patches arranged into an original geometric pattern, a rotary cutter set aside, measuring rulers, folded fabrics, and a sewing machine positioned at the far end.",
        "Draw an urban planner's desk with a physical model of a pedestrian plaza, removable building blocks, tracing overlays, a notebook, and one hand moving a model bench to open a wider route.",
        "Draw a family historian's desk with old photographs in protective sleeves, handwritten interview notes, labeled envelopes, a flatbed scanner, and a magnifying glass beside a photograph being identified.",
        "Draw a comic letterer's desk with an original page about a gardener losing a hat, speech balloons outlined on tracing paper, dip pens, an ink bottle, and a ruler kept clear of the wet page.",
        "Draw a neighborhood newsletter editor's desk with folded page proofs, a screen showing a simple page layout, notices from local clubs, a stapler, and a stack of finished newsletters ready for delivery.",
        "Draw a calligrapher's desk with an original invitation headed WELCOME, practice strokes on spare sheets, a pen rest, metal nibs in a dish, and a hand carefully turning the finished page by its dry edge.",
        "Draw a perfumer's desk with labeled sample bottles, paper scent strips standing in a holder, an open notebook of original trial names, a scale, and a few botanical ingredients on a separate tray.",
        "Draw a bicycle mechanic's bench with a wheel held in a truing stand, spoke tools, a disassembled hub, grease on a rag, and replacement spokes arranged parallel along the clear edge of the bench.",
        "Draw a model-aircraft builder's table with an uncovered wooden wing frame, ribs aligned on a plan, clamps, a sanding block, and a finished fuselage supported on padded stands beside the work.",
        "Draw a board-game designer's desk with an original garden-themed prototype, blank-backed cards, hand-cut tokens, dice, a notebook of playtest observations, and a player moving one token during a test.",
        "Draw a printmaker's table with a lino block showing an original beetle design, carving tools with their handles facing outward, an ink roller, and a newly pulled proof drying beside the block.",
        "Draw an origami instructor's table with successive stages of an original folded fish, paper squares, a bone folder, a learner following the next fold, and completed forms suspended on a thread above the table.",
        "Draw a puppet maker's bench with a jointed wooden figure being strung, spools of cord, carved hands, a control bar, and an unfinished fabric costume draped over a nearby stool.",
    ],
    "landscapes": [
        "Draw a path through a bamboo grove after a breeze, with tall segmented stems leaning at different angles, fallen leaves gathered along the path, and a visitor passing beneath a narrow opening of sky.",
        "Draw a redwood forest clearing with an immense hollow trunk, a fallen limb covered in ferns, low shafts of light, and hikers standing apart to appreciate the scale of the living trees.",
        "Draw the entrance to a limestone cave, with fluted rock, hanging roots, a shallow clear pool, and a guide's lantern illuminating the first bend while daylight remains visible behind the visitors.",
        "Draw a glacier ending above a moraine field, with fractured blue-ice forms described through hatching, bands of stones, a meltwater trickle, and a survey marker on a distant gravel ridge.",
        "Draw wheat harvesting across a broad plain, with a combine moving along one strip, cut stubble in the foreground, loose straw curling behind the machine, and grain trailers waiting near a windbreak.",
        "Draw flooded rice paddies seen from a raised footpath, with young plants in uneven rows, a farmer guiding a water buffalo, reflections between the seedlings, and tiled farm roofs beyond the fields.",
        "Draw an olive harvest on a dry hillside, with nets spread beneath twisted trees, workers reaching into the branches from low ladders, sacks beside a cart, and terraces descending toward the valley.",
        "Draw a lavender farm during harvest, with cut stems bundled along a field edge, a worker carrying a basket, low stone outbuildings, and remaining flowering rows following the rolling ground.",
        "Draw a waterfall descending in several shelves through a narrow canyon, with spray drifting over the nearest pool, mineral streaks on the rock, and a distant footpath crossing above the upper cascade.",
        "Draw a dry riverbed passing beneath a natural sandstone arch, with rounded stones on the channel floor, wind-shaped shrubs, layered cliffs, and a trail of footprints leading toward shade.",
        "Draw a caravan of pack camels crossing a dune saddle, with long shadows describing the slope, wind-combed sand in the foreground, bundled supplies, and the distant dunes fading into open sky.",
        "Draw a northern fjord with fishing huts on the shore, steep walls rising from deep water, one low cloud caught between ridges, and a skiff leaving a curved wake near the landing.",
        "Draw a monastery clinging to a coastal cliff, seen from the footpath below, with stepped retaining walls, tiled roofs, laundry in a sheltered yard, and waves breaking far beneath the buildings.",
        "Draw a town square being prepared for a daytime festival, with workers stretching bunting between buildings, folding chairs carried across the paving, an empty stage, and a fountain at the center.",
        "Draw a former brick factory turned into a public garden, with the chimney preserved among young trees, flower beds tracing old foundations, visitors along a gravel path, and benches made from reused beams.",
        "Draw an airport viewed from a grassy ridge, with aircraft parked at different angles, service roads between terminals, a windsock in the middle distance, and wild grasses filling the near foreground.",
        "Draw a suspension footbridge across a jungle gorge, with sagging cable lines, narrow wooden planks, large leaves framing one entrance, and a pair of walkers spaced well apart over the chasm.",
        "Draw a high desert canyon with visibly banded sedimentary walls, a dry wash winding between them, a foreground cluster of yucca, and an eroded rock spire standing beyond the canyon mouth.",
        "Draw a tropical forest floor dominated by enormous buttress roots, with vines rising into the canopy, fungi along a fallen branch, and a shaft of light reaching a patch of young leaves.",
        "Draw a petrified forest on an open mesa, with broken mineralized trunks showing ring patterns, angular fragments among sparse shrubs, and layered badlands extending toward a low horizon.",
        "Draw an iceberg with a natural arch drifting offshore, with the arch reflected in calm water, fractured ice along the base, a seabird near the opening, and a distant dark coastline.",
        "Draw a valley of tall eroded rock pinnacles with dwellings cut into several formations, narrow footpaths between gardens, a donkey carrying baskets, and long shadows showing the irregular terrain.",
        "Draw a deep stone stepwell from its upper rim, with repeated flights of stairs descending toward water, shaded galleries on one side, visitors at different levels, and plants rooted in cracks near the top.",
        "Draw a low country landscape of windmills and drainage ditches, with a farmer crossing a narrow footbridge, reflected sails in the water, rows of poplars, and broad fields beneath a restless sky.",
        "Draw a sunken botanical garden inside an old urban quarry, with paths following ledges, trees rooted below the surrounding streets, a lift tower at one edge, and people pausing on a lookout platform.",
        "Draw a traditional brick kiln yard on the edge of a village, with stacked unfired bricks under lean-to roofs, clay being brought by cart, an inactive kiln, and trees rising behind the work buildings.",
        "Draw a pine-covered coastal headland with a sea cave at its base, a kayaker paddling toward the opening, waves reflecting onto the rock ceiling, and bent trees gripping the cliff above.",
        "Draw a dense city roofscape with laundry lines, water tanks, stair enclosures, and residents tending a few pots, viewed from an opposite roof as birds pass between the layered buildings.",
        "Draw a reservoir spillway after a dry season, with stepped concrete channels exposed, a narrow stream at the bottom, maintenance stairs along one wall, and the distant reservoir held behind the dam.",
        "Draw a farm lane lined with tall poplars during fruit harvest, with stacked wooden crates, an open barn, a tractor turning into the lane, and fallen leaves drifting across the wheel tracks.",
        "Draw a lunar ridge seen from beside a parked exploration rover, with parallel wheel tracks across fine regolith, scattered angular rocks, long sharp shadows, and Earth low above the distant horizon.",
        "Draw an Antarctic research outpost at the edge of a snowfield, with raised buildings, linked walkways, supply sleds, flag markers leading into the distance, and mountains emerging through windblown snow.",
    ],
    "scientific_objects": [
        "Draw an armillary sphere in a museum workshop, with nested rings tilted around a central globe, an adjustment screw, a padded stand, and a technician aligning one ring with a reference mark.",
        "Draw a historical wheel barometer opened for inspection, with its circular dial, internal cord and pulley arrangement, wooden back panel, and removed screws arranged neatly on a cloth.",
        "Draw a gyroscope demonstration on a low table, with the rotor mounted inside concentric pivoting rings, a pull cord set aside, and a visitor tilting the outer support while the rotor axis remains steady.",
        "Draw a Galileo thermometer with floating glass bulbs at different heights, each carrying a small numbered tag, beside its open wooden case and an ordinary room thermometer for comparison.",
        "Draw a sextant resting on a folded cloth with its graduated arc, movable index arm, mirrors and telescope clearly distinguished, an open protective case, and a hand adjusting the index knob.",
        "Draw a handheld stereoscope being used to view an original pair of garden photographs, with the double image card inserted in its holder, the two eyepieces, and spare cards spread on a side table.",
        "Draw a horseshoe magnet beneath a sheet of paper covered in iron filings, with curved filing patterns concentrated near the poles, a shaker set aside, and a student tapping the paper edge lightly.",
        "Draw a tuning fork touching the surface of a shallow water dish, with droplets lifting near the vibrating prongs, concentric ripples farther out, and a rubber striking pad beside the experiment.",
        "Draw a Wimshurst electrostatic machine as a museum object, with two counter-rotating disks, metal sectors, a hand crank, collection combs, and rounded discharge terminals separated above the base.",
        "Draw a classroom cloud chamber viewed through its clear cover, with a few fine condensation tracks visible above the dark base, a side light, an insulating enclosure, and observers looking down without touching it.",
        "Draw a ripple tank demonstration with a straight vibrating paddle at one end, parallel wave fronts crossing the water toward a barrier gap, and spreading curved wave fronts beyond the opening.",
        "Draw a hydrometer floating upright in a tall transparent cylinder, its narrow stem crossing the liquid surface, with a second empty cylinder, a tray beneath both vessels, and a viewer checking the meniscus at eye level.",
        "Draw an optical spectrometer on a laboratory bench, with a prism on a central turntable, a collimator and viewing telescope on adjustable arms, engraved angle marks, and a closed lens box beside it.",
        "Draw a sealed petri dish containing branching fungal growth as a natural-history observation, with the circular colonies clearly separated, a hand lens above the lid, and a notebook recording their shapes.",
        "Draw a crystal-lattice teaching model made from two alternating kinds of spheres joined by rods in a cubic arrangement, with spare pieces in a tray and one open edge revealing the interior connections.",
        "Draw a simple water-distillation apparatus as an assembled teaching display, with a boiling flask, angled condenser, receiving flask, cooling-water hoses, and clamps visibly supporting the glassware.",
        "Draw a historical vacuum pump beside a bell jar containing a feather and a coin, with the jar resting on a sealed base, the pump handle, a connecting tube, and the demonstration placard turned toward visitors.",
        "Draw an open benchtop centrifuge with balanced pairs of sample tubes arranged opposite each other, a removable rotor, a closed tube rack beside it, and a technician checking the rotor while the machine is stopped.",
        "Draw a planimeter tracing the boundary of an irregular pond on a paper map, with its anchored pole, hinged arms, measuring wheel, and a hand guiding the tracing point along the shoreline.",
        "Draw an abacus being used at a market bookkeeping desk, with fingers moving beads on several rods, a handwritten tally sheet, a pencil, and a small pile of receipt slips beside the wooden frame.",
        "Draw a slide rule partly withdrawn from its leather sleeve, with the sliding center strip, transparent cursor, end stops, and a hand positioning the cursor while a calculation notebook lies open nearby.",
        "Draw a mechanical calculator with its outer cover removed, exposing rows of interlocking digit wheels, a hand crank, keyboard linkages, and an output window, with the detached cover leaning beside the base.",
        "Draw a pneumatic tube demonstration with a transparent curved tube, a padded capsule visible inside, a receiving chamber with its door open, and a hand setting a second capsule into the loading station.",
        "Draw a Chladni plate demonstration with a square metal plate supported at its center, sand gathered along symmetrical nodal lines, a violin bow touching one edge, and loose sand remaining in the surrounding tray.",
        "Draw a block-and-tackle teaching rig with rope threaded alternately around upper and lower pulleys, a suspended weight on the lower block, the free rope end held by a student, and the upper block attached to a rigid frame.",
        "Draw a bimetallic-strip thermostat model opened to show a coiled strip linked to an electrical contact, with a pointer on a temperature dial, a transparent protective cover set aside, and short labels identifying coil and contact.",
        "Draw a stethoscope laid beside a wooden anatomical model of the outer torso, with ear tips, flexible tubing, and the diaphragm clearly visible, a folded cloth, and a notebook of observational sketches.",
        "Draw a nautilus shell specimen cut to reveal successive chambers, with the intact outer shell placed beside it, a padded specimen mount, a scale bar, and the spiral septa carefully distinguished from the outer wall.",
        "Draw an enlarged model of an insect compound eye on a biology classroom table, with several hexagonal surface units lifted to reveal tapered internal structures, a pointer, and an ordinary insect model for scale context.",
        "Draw an inclined-plane experiment with a wheeled cart resting against a stop on an adjustable ramp, angle markings at the support hinge, a measuring tape along the ramp, and a student preparing to release the cart.",
        "Draw an analog oscilloscope as a working laboratory object, with a smooth repeating trace on its gridded screen, labeled TIME and VOLTS controls, a probe held clear of the bench, and coiled leads beside it.",
        "Draw a bellows camera on a studio stand, its pleated bellows extended between lens board and rear frame, a ground-glass focusing screen open at the back, and an original still life of pears arranged in front of it.",
    ],
}


VERSION_METADATA = {
    "version": VERSION,
    "base_version": "v4",
    "status": "Prepared next dataset; does not change an active run.",
    "train_count": 512,
    "heldout_count": 50,
    "retained_train_count": 256,
    "added_train_count": 256,
    "domain_count": 16,
    "added_per_illustration_domain": 32,
    "train_per_domain": {domain: 48 if domain in ADDITIONS else 16
                         for domain in base.VERSION_METADATA["heldout_per_domain"]},
    "heldout_per_domain": deepcopy(base.VERSION_METADATA["heldout_per_domain"]),
    "kinds": {"train": {"diagram": 128, "illustration": 384},
              "heldout": {"diagram": 26, "illustration": 24}},
    "training_illustration_fraction": .75,
    "split_unit": "Complete scenario/brief; domains remain shared across splits.",
    "selection": "Append 32 authored scenes per illustration domain to the unchanged v4 training prefix.",
    "benchmark": "All 50 v4 held-out rows, including their order, IDs, prompt strings and specs, are unchanged.",
    "heldout_sha256": V4_HELDOUT_SHA256,
    "reference_policy": "Original task descriptions; no copied artwork or reconstructed source prompts.",
    "scope": "Full-size fine-ink scenes and detailed objects for blog artwork; v4 technical fixtures remain intact.",
}


def dataset(split: str) -> list[dict]:
    """Return independent rows; the v4 prefix and entire benchmark are untouched."""
    if split not in {"train", "heldout"}:
        raise ValueError("split must be train or heldout")
    rows = base.dataset(split)
    if split == "train":
        for domain, scenes in ADDITIONS.items():
            for index, scene in enumerate(scenes, 16):
                rows.append(dict(id=f"train-{domain}-{index:02d}", kind="illustration", domain=domain,
                                 subject=scene.removeprefix("Draw ").rstrip("."), prompt=f"{scene} {STYLE}",
                                 spec=dict(type="scene", required_content=scene)))
    return rows


def _serialized(rows):
    return json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def _content_words(subject):
    # A transparent lexical aid for manual review, not a semantic equivalence test.
    generic = {"a", "an", "the", "and", "or", "of", "to", "in", "on", "at", "for", "from",
               "with", "its", "their", "one", "two", "three", "while", "by", "as", "into",
               "above", "below", "beside", "behind", "nearby", "near", "around", "across",
               "through", "over", "under", "beneath", "between", "beyond", "toward", "along",
               "open", "small", "large", "old", "visible", "clearly", "showing", "draw", "s"}
    return set(re.findall(r"[a-z]+", subject.casefold())) - generic


def closest_heldout_scenes(limit=8):
    """Rank same-domain additions against held-out scenes for human inspection."""
    added = dataset("train")[256:]
    heldout = [row for row in base.dataset("heldout") if row["kind"] == "illustration"]
    pairs = []
    for row in added:
        words = _content_words(row["subject"])
        for other in heldout:
            if row["domain"] != other["domain"]:
                continue
            reference = _content_words(other["subject"])
            shared = words & reference
            pairs.append(dict(train_id=row["id"], heldout_id=other["id"],
                              word_jaccard=round(len(shared) / len(words | reference), 4),
                              shared_words=sorted(shared), train_subject=row["subject"],
                              heldout_subject=other["subject"]))
    return sorted(pairs, key=lambda pair: (-pair["word_jaccard"], pair["train_id"], pair["heldout_id"]))[:limit]


def audit() -> dict:
    """Check exact retention, balance and uniqueness; expose lexical review aids."""
    base_audit = base.audit()
    train, heldout = dataset("train"), dataset("heldout")
    original_train, original_heldout = base.dataset("train"), base.dataset("heldout")
    if set(ADDITIONS) != set(base.ILLUSTRATION_SCENES) or any(len(scenes) != 32 for scenes in ADDITIONS.values()):
        raise ValueError("Each of the eight illustration domains must add exactly 32 scenarios")
    if len(train) != 512 or len(heldout) != 50:
        raise ValueError("dataset size changed")
    if _serialized(train[:256]) != _serialized(original_train):
        raise ValueError("v4 training rows changed")
    if _serialized(heldout) != _serialized(original_heldout):
        raise ValueError("v4 held-out rows changed")
    heldout_hash = hashlib.sha256(_serialized(heldout)).hexdigest()
    if heldout_hash != V4_HELDOUT_SHA256:
        raise ValueError("frozen v4 benchmark content changed")
    rows = train + heldout
    if len({row["id"] for row in rows}) != len(rows):
        raise ValueError("duplicate ID")
    if len({row["prompt"] for row in rows}) != len(rows):
        raise ValueError("duplicate prompt")
    subjects = [row["subject"].casefold() for row in rows]
    if len(set(subjects)) != len(subjects):
        raise ValueError("duplicate scenario or train/held-out scenario overlap")
    by_domain = {split: dict(Counter(row["domain"] for row in values))
                 for split, values in (("train", train), ("heldout", heldout))}
    by_kind = {split: dict(Counter(row["kind"] for row in values))
               for split, values in (("train", train), ("heldout", heldout))}
    if by_domain["train"] != VERSION_METADATA["train_per_domain"] or by_kind != VERSION_METADATA["kinds"]:
        raise ValueError("dataset composition changed")
    return dict(version=VERSION, status=VERSION_METADATA["status"], counts={"train":512, "heldout":50},
                retained_train_count=256, added_train_count=256, by_domain=by_domain, by_kind=by_kind,
                unique_prompts=len(rows), exact_scenario_overlap=0, v4_training_prefix_unchanged=True,
                v4_heldout_bytes_unchanged=True,
                heldout_sha256=heldout_hash,
                technical_fixtures_valid=all(base_audit[key] for key in
                    ("graph_references_valid", "chart_dimensions_valid", "database_references_valid")),
                closest_added_heldout_pairs=closest_heldout_scenes(),
                limitations=["The same 50-row benchmark has 24 illustrations and 26 diagrams; report results by kind as well as overall.",
                             "Shared domains, objects and visual vocabulary remain across splits.",
                             "Exact checks and lexical ranking cannot prove semantic independence or aesthetic quality.",
                             "New scenarios were reviewed against the held-out scene identities; rendered results still need visual review."])


if __name__ == "__main__":
    print(json.dumps(audit(), ensure_ascii=False, indent=2))
