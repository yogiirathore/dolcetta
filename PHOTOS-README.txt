HOW TO ADD YOUR OWN ITEM PHOTOS

1. Take 3-4 photos of each item (square, good light, plain or marble background).
2. Name them with the item id below + -1, -2, -3, -4 and .jpg, e.g. pastry-red-velvet-pastry-1.jpg
3. Put them in img/items/
4. In index.html find  const GALLERY={};  and add the item with its photo count, e.g.
   const GALLERY={'pastry-red-velvet-pastry':4, 'donut-nutella-donut':3};
5. Optional 360 view: 24 photos taken while turning the item on a plate, saved as
   img/items/<item-id>/spin-1.jpg ... spin-24.jpg, then add  '<item-id>':24  to  const SPIN={};

Or just send the photos on chat with the item name and Claude will add them.

ITEM IDS
pastry-butterscotch-pastry                    Butterscotch Pastry
pastry-red-velvet-pastry                      Red Velvet Pastry
pastry-chocolate-truffle-pastry               Chocolate Truffle Pastry
pastry-belgian-truffle-pastry                 Belgian Truffle Pastry
pastry-hazelnut-pastry                        Hazelnut Pastry
pastry-blueberry-cheese-pastry                Blueberry Cheese Pastry
pastry-biscoff-cheese-pastry                  Biscoff Cheese Pastry
brownie-chocolate-garnish-brownie             Chocolate Garnish Brownie
brownie-biscoff-garnish-brownie               Biscoff Garnish Brownie
brownie-hazelnut-garnish-brownie              Hazelnut Garnish Brownie
donut-truffle-donut                           Truffle Donut
donut-hazelnut-donut                          Hazelnut Donut
donut-nutella-donut                           Nutella Donut
donut-biscoff-donut                           Biscoff Donut
tub-truffle-tub-cake                          Truffle Tub Cake
tub-hazelnut-tub-cake                         Hazelnut Tub Cake
bun-truffle-bun                               Truffle Bun
bun-nutella-bun                               Nutella Bun
bun-truffle-taco                              Truffle Taco
bun-hazelnut-taco                             Hazelnut Taco
bun-rum-ball                                  Rum Ball
roll-butterscotch-cream-roll                  Butterscotch Cream Roll
roll-chocolate-cream-roll                     Chocolate Cream Roll
roll-vanilla-muffin                           Vanilla Muffin
roll-chocolate-muffin                         Chocolate Muffin
roll-mawa-dry-cake                            Mawa Dry Cake
savoury-aloo-patty                            Aloo Patty
savoury-paneer-tandoori                       Paneer Tandoori
combo-coffee-break-combo                      Coffee Break Combo
combo-brownie-coffee-combo                    Brownie Coffee Combo
combo-croissant-coffee-combo                  Croissant Coffee Combo
combo-shake-pastry-combo                      Shake & Pastry Combo
combo-oreo-treat-combo                        Oreo Treat Combo
combo-mojito-snack-combo                      Mojito Snack Combo
combo-pizza-party-combo                       Pizza Party Combo
combo-burger-mojito-combo                     Burger & Mojito Combo
combo-hot-dog-combo                           Hot Dog Combo
combo-dolcetta-premium-combo                  Dolcetta Premium Combo
iced-ice-coffee                               Ice Coffee
iced-ice-latte                                Ice Latte
iced-iced-americano                           Iced Americano
iced-vanilla-iced-latte                       Vanilla Iced Latte
iced-caramel-iced-latte                       Caramel Iced Latte
iced-iced-mocha                               Iced Mocha
iced-vietnamese-ice-brew                      Vietnamese Ice Brew
frappe-caf-frappe                             Café Frappe
frappe-mocha-frappe                           Mocha Frappe
frappe-caramel-frappe                         Caramel Frappe
frappe-hazelnut-frappe                        Hazelnut Frappe
frappe-irish-frappe                           Irish Frappe
frappe-tiramisu-frappe                        Tiramisu Frappe
frappe-choco-frappe                           Choco Frappe
frappe-double-choco-chip-frappe               Double Choco Chip Frappe
frappe-oreo-frappe                            Oreo Frappe
frappe-nutella-frappe                         Nutella Frappe
frappe-brownie-frappe                         Brownie Frappe
frappe-biscoff-frappe                         Biscoff Frappe
shake-butterscotch-shake                      Butterscotch Shake
shake-black-currant-shake                     Black Currant Shake
shake-strawberry-shake                        Strawberry Shake
shake-oreo-shake                              Oreo Shake
shake-chocolate-shake                         Chocolate Shake
shake-kitkat-shake                            KitKat Shake
shake-nutella-shake                           Nutella Shake
shake-belgian-crunch-shake                    Belgian Crunch Shake
shake-red-velvet-shake                        Red Velvet Shake
shake-brownie-shake                           Brownie Shake
shake-blueberry-shake                         Blueberry Shake
shake-biscoff-shake                           Biscoff Shake
shake-ferrero-rocher-shake                    Ferrero Rocher Shake
shake-paan-shake                              Paan Shake
shake-kesar-badam-shake                       Kesar Badam Shake
shake-peanut-butter-shake                     Peanut Butter Shake
slush-ice-blue                                Ice Blue
slush-litchi-slush                            Litchi Slush
slush-strawberry-slush                        Strawberry Slush
slush-black-sea-gala                          Black Sea Gala
smoothie-mango-smoothie                       Mango Smoothie
smoothie-strawberry-smoothie                  Strawberry Smoothie
smoothie-blueberry-smoothie                   Blueberry Smoothie
smoothie-banana-smoothie                      Banana Smoothie
mojito-classic-lemonade                       Classic Lemonade
mojito-virgin-mojito                          Virgin Mojito
mojito-black-currant-mojito                   Black Currant Mojito
mojito-strawberry-mojito                      Strawberry Mojito
mojito-watermelon-mojito                      Watermelon Mojito
mojito-green-apple-mojito                     Green Apple Mojito
mojito-blue-cura-ao-mojito                    Blue Curaçao Mojito
mojito-cranberry-mojito                       Cranberry Mojito
tea-lemon-iced-tea                            Lemon Iced Tea
tea-peach-iced-tea                            Peach Iced Tea
tea-strawberry-iced-tea                       Strawberry Iced Tea
tea-cranberry-iced-tea                        Cranberry Iced Tea
tea-watermelon-iced-tea                       Watermelon Iced Tea
tea-red-bull-iced-tea                         Red Bull Iced Tea
hot-cappuccino                                Cappuccino
hot-caf-latte                                 Café Latte
hot-caf-mocha                                 Café Mocha
hot-caramel-cappuccino-latte                  Caramel Cappuccino / Latte
hot-hazelnut-cappuccino-latte                 Hazelnut Cappuccino / Latte
hot-tiramisu-cappuccino-latte                 Tiramisu Cappuccino / Latte
hot-irish-cappuccino-latte                    Irish Cappuccino / Latte
hot-nutella-cappuccino-latte                  Nutella Cappuccino / Latte
hot-biscoff-cappuccino-latte                  Biscoff Cappuccino / Latte
hot-flat-white                                Flat White
hot-vanilla-cappuccino-latte                  Vanilla Cappuccino / Latte
black-espresso                                Espresso
black-americano                               Americano
black-macchiato                               Macchiato
black-signature-affogato                      Signature Affogato
choc-hot-chocolate                            Hot Chocolate
choc-hot-nutella                              Hot Nutella
choc-hazelnut-hot-chocolate                   Hazelnut Hot Chocolate
choc-caramel-hot-chocolate                    Caramel Hot Chocolate
choc-hot-rocher                               Hot Rocher
addon-extra-espresso-shot                     Extra Espresso Shot
addon-ice-cream-scoop                         Ice Cream Scoop
addon-chocolate-chips                         Chocolate Chips
addon-chocolate-syrup                         Chocolate Syrup
addon-flavoured-syrup                         Flavoured Syrup
