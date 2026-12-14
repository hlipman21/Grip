// Off-Road Maps (Database) - beta catalog: Texas.
// Each place: name, type, city, county, lat, lon, approx (pin is near the town, not exact),
// src (who publishes the maps), maps: [title, url, kind] where kind 'pdf' = PDF file, 'page' = web page with the map(s).
// Federal maps (NPS, USFS) are public domain. State and private park maps are linked, not copied.
(function () {
  const TPWD = 'Texas Parks & Wildlife';
  const NPS = 'National Park Service', USFS = 'USDA Forest Service', TFS = 'Texas A&M Forest Service';
  const npg = id => 'https://www.nps.gov/npgallery/GetAsset/' + id;
  const mvum = f => 'https://www.fs.usda.gov/sites/nfs/files/r08/texas/publication/' + encodeURIComponent(f + ' MVUM 2025') + '.pdf';
  const fsmap = f => 'https://data.fs.usda.gov/geodata/rastergateway/data3/Forest/' + encodeURIComponent(f) + '.pdf';
  const RIDE = 'https://tpwd.texas.gov/state-parks/texas-off-highway-program/where-to-ride-ohvs-in-texas';
  const gmap = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);

  const P = [
    // ---------- National Park Service ----------
    { n: 'Big Bend National Park', t: 'np', c: 'Big Bend National Park', co: 'Brewster', la: 29.3278, lo: -103.2059, s: NPS,
      m: [['Park map', npg('a1647b7efdee4350891aafbd28331d1c'), 'pdf'], ['All park maps', 'https://www.nps.gov/bibe/planyourvisit/maps.htm', 'page']] },
    { n: 'Guadalupe Mountains National Park', t: 'np', c: 'Salt Flat', co: 'Culberson', la: 31.9069, lo: -104.8683, s: NPS,
      m: [['Park map', npg('885d9357-5685-442c-8290-03ba4cd09529'), 'pdf'], ['All park maps', 'https://www.nps.gov/gumo/planyourvisit/maps.htm', 'page']] },
    { n: 'Padre Island National Seashore', t: 'np', c: 'Corpus Christi', co: 'Kleberg', la: 27.4236, lo: -97.2986, s: NPS,
      m: [['Park map (beach driving)', npg('e5e6af58-2f53-4697-8e8a-c6f0a8b825f1'), 'pdf'], ['Area map', 'https://npgallery.nps.gov/GetAsset/83934285-f2d0-45ed-8d87-c9f35bad00e6/original.pdf', 'pdf'], ['Driving down island', 'https://www.nps.gov/pais/planyourvisit/drivingdownisland.htm', 'page']] },
    { n: 'Lake Meredith National Recreation Area', t: 'np', c: 'Fritch', co: 'Hutchinson / Potter / Moore', la: 35.596, lo: -101.697, s: NPS, ohv: true,
      m: [['Park map (Rosita + Blue Creek ORV areas)', 'https://www.nps.gov/alfl/planyourvisit/upload/LAMRmap1.pdf', 'pdf'], ['Off-road vehicle rules + permit', 'https://www.nps.gov/lamr/planyourvisit/ohv-off-highway-vehicles.htm', 'page']] },
    { n: 'Amistad National Recreation Area', t: 'np', c: 'Del Rio', co: 'Val Verde', la: 29.534, lo: -101.073, s: NPS,
      m: [['Park map', npg('3ec375f8-822c-4fe6-a2e9-5a263adbe1e8'), 'pdf'], ['All park maps', 'https://www.nps.gov/amis/planyourvisit/maps.htm', 'page']] },
    { n: 'Big Thicket National Preserve', t: 'np', c: 'Kountze', co: 'Hardin', la: 30.4583, lo: -94.3878, s: NPS,
      m: [['Turkey Creek Unit trails', 'https://www.nps.gov/bith/planyourvisit/upload/Turkey-Creek-Unit-Trail-Map-508.pdf', 'pdf'], ['Big Sandy Creek Unit trails', 'https://www.nps.gov/bith/planyourvisit/upload/FINAL-Big-Sandy-Creek-Unit-Trail-Brochure-June-2017-508.pdf', 'pdf'], ['All preserve maps', 'https://www.nps.gov/bith/planyourvisit/maps.htm', 'page']] },

    // ---------- National Forests & Grasslands ----------
    { n: 'Sam Houston National Forest', t: 'nf', c: 'New Waverly', co: 'Montgomery / Walker / San Jacinto', la: 30.47, lo: -95.38, s: USFS, ohv: true,
      m: [['MVUM 2025', mvum('Sam Houston'), 'pdf'], ['Forest map', fsmap('Sam Houston National Forest'), 'pdf'], ['OHV multiple-use trails', 'https://www.fs.usda.gov/r08/texas/recreation/trails/sam-houston-multiple-use-trails', 'page']] },
    { n: 'Davy Crockett National Forest', t: 'nf', c: 'Ratcliff', co: 'Houston / Trinity', la: 31.32, lo: -95.12, s: USFS,
      m: [['MVUM 2025', mvum('Davy Crockett'), 'pdf'], ['Forest map', fsmap('Davy Crockett National Forest'), 'pdf']] },
    { n: 'Angelina National Forest', t: 'nf', c: 'Zavalla', co: 'Angelina / Jasper / Nacogdoches / San Augustine', la: 31.2, lo: -94.35, s: USFS,
      m: [['MVUM 2025', mvum('Angelina'), 'pdf'], ['Forest map', fsmap('Angelina National Forest'), 'pdf']] },
    { n: 'Sabine National Forest', t: 'nf', c: 'Hemphill', co: 'Sabine / Shelby / San Augustine / Jasper / Newton', la: 31.35, lo: -93.85, s: USFS,
      m: [['MVUM 2025', mvum('Sabine'), 'pdf'], ['Forest map', fsmap('Sabine National Forest'), 'pdf']] },
    { n: 'Caddo National Grassland', t: 'ng', c: 'Honey Grove', co: 'Fannin', la: 33.73, lo: -95.96, s: USFS,
      m: [['MVUM 2025', mvum('Caddo'), 'pdf'], ['Grassland map', fsmap('Caddo National Grassland'), 'pdf']] },
    { n: 'Lyndon B. Johnson National Grassland', t: 'ng', c: 'Decatur', co: 'Wise', la: 33.38, lo: -97.62, s: USFS,
      m: [['MVUM 2025', mvum('LBJ'), 'pdf'], ['Grassland map', fsmap('Lyndon B. Johnson National Grassland'), 'pdf']] },
    { n: 'Rita Blanca National Grassland', t: 'ng', c: 'Texline', co: 'Dallam', la: 36.37, lo: -102.85, s: USFS, approx: true,
      m: [['MVUM 2025 (Kiowa + Rita Blanca)', 'https://www.fs.usda.gov/media/241153', 'pdf']] },

    // ---------- State forests ----------
    { n: 'W. Goodrich Jones State Forest', t: 'sf', c: 'Conroe', co: 'Montgomery', la: 30.24, lo: -95.48, s: TFS,
      m: [['Forest map', 'https://tfsweb.tamu.edu/wp-content/uploads/2024/05/JonesSF.pdf', 'pdf'], ['Forest page', 'https://tfsweb.tamu.edu/jones-state-forest', 'page']] },
    { n: 'I.D. Fairchild State Forest', t: 'sf', c: 'Rusk', co: 'Cherokee', la: 31.8, lo: -95.37, s: TFS, approx: true,
      m: [['Forest page + map', 'https://tfsweb.tamu.edu/fairchild-state-forest/', 'page']] },
    { n: 'E.O. Siecke State Forest', t: 'sf', c: 'Kirbyville', co: 'Newton', la: 30.67, lo: -93.82, s: TFS, approx: true,
      m: [['Trail map', 'https://tfsweb.tamu.edu/elibrary-item/siecke-state-forest-trail-map', 'page']] },
    { n: 'Masterson State Forest', t: 'sf', c: 'Buna', co: 'Jasper', la: 30.47, lo: -93.97, s: TFS, approx: true,
      m: [['Trail map', 'https://tfsweb.tamu.edu/elibrary-item/masterson-state-forest-trail-map', 'page']] },
    { n: 'John Henry Kirby Memorial State Forest', t: 'sf', c: 'Woodville', co: 'Tyler', la: 30.62, lo: -94.42, s: TFS, approx: true,
      m: [['Forest map', 'https://tfsweb.tamu.edu/elibrary-item/john-henry-kirby-state-forest', 'page']] },

    // ---------- Off-road parks (private) ----------
    { n: 'Xtreme Off Road Park & Beach', t: 'or', c: 'Crosby', co: 'Harris', la: 29.893, lo: -95.064, s: 'Park website', ohv: true,
      m: [['Park map', 'https://xtremeoffroading.com/park-map', 'page'], ['Trail updates', 'https://xtremeoffroading.com/trail-updates', 'page']] },
    { n: 'Hidden Falls Adventure Park', t: 'or', c: 'Marble Falls', co: 'Burnet', la: 30.578, lo: -98.19, s: 'Private park', ohv: true, approx: true,
      note: 'Trail map is handed out at check-in. Snap or download it, then attach it here for offline use.',
      m: [['Directions', gmap('Hidden Falls Adventure Park, 7030 RR 1431, Marble Falls, TX'), 'page']] },
    { n: 'Barnwell Mountain Recreational Area', t: 'or', c: 'Gilmer', co: 'Upshur', la: 32.79, lo: -94.94, s: 'TMTC park (on TPWD list)', ohv: true, approx: true,
      note: 'Trail map is handed out at check-in. Texas OHV decal required.',
      m: [['Directions', gmap('Barnwell Mountain Recreational Area, 6284 State Hwy 155 N, Gilmer, TX'), 'page'], ['TPWD OHV venue list', RIDE, 'page']] },
    { n: 'Katemcy Rocks', t: 'or', c: 'Mason', co: 'Mason', la: 30.83, lo: -99.2, s: 'Park website', ohv: true, approx: true,
      note: 'Open on scheduled weekends only. Check the park calendar.',
      m: [['Trails + obstacles', 'https://katemcyrocks.com/off-road-trails-obstacles-texas/', 'page'], ['Park website', 'https://katemcyrocks.com/', 'page']] },
  ];

  // ---------- Public OHV venues from TPWD "Ride Texas" (Texas OHV decal required) ----------
  const ohv = [
    ['Buffalo Springs Lake OHV Area', 'Lubbock', 'Lubbock', 33.53, -101.71],
    ['Lake Mackenzie Recreation Area', 'Silverton', 'Briscoe', 34.54, -101.44],
    ['Twin Buttes OHV Area', 'San Angelo', 'Tom Green', 31.38, -100.53],
    ['Escondido Draw Recreational Area', 'Ozona', 'Crockett', 30.5894, -101.572],
    ['Moss Creek Lake ATV Park', 'Big Spring', 'Howard', 32.23, -101.32],
    ['San Felipe Park', 'Fabens', 'El Paso', 31.49, -106.16],
    ['Northwest OHV Park', 'Bridgeport', 'Wise', 33.21, -97.75],
    ['Lake Buffalo OHV Area', 'Iowa Park', 'Wichita', 33.95, -98.67],
    ['Childress ATV Park', 'Childress', 'Childress', 34.43, -100.2, 'https://www.cityofchildress.com/culture-recreation'],
    ['White River Reservoir', 'Spur', 'Crosby', 33.46, -101.08],
    ['Mud Buddies ATV Park', 'Hallettsville', 'Lavaca', 29.44, -96.94],
  ];
  for (const [n, c, co, la, lo, web] of ohv) P.push({ n, t: 'or', c, co, la, lo, s: TPWD + ' (OHV venue list)', ohv: true, approx: n !== 'Escondido Draw Recreational Area',
    note: 'Public OHV venue. Texas OHV decal required. No official trail map online; call ahead.',
    m: [['TPWD OHV venue list', RIDE, 'page'], ...(web ? [['Venue website', web, 'page']] : []), ['Directions', gmap(n + ', ' + c + ', TX'), 'page']] });

  // ---------- Texas state parks (TPWD list; each park's official map page) ----------
  const sp = `Abilene State Park|Tuscola|32.240731|-99.879139|abilene
Albert & Bessie Kronkosky State Natural Area|Pipe Creek|29.74032304|-98.83809256|albert-bessie-kronkosky
Atlanta State Park|Atlanta|33.230731|-94.249693|atlanta
Balmorhea State Park|Toyahvale|30.945036|-103.786663|balmorhea
Bastrop State Park|Bastrop|30.110149|-97.286864|bastrop
Bentsen-Rio Grande Valley State Park|Mission|26.186987|-98.381888|bentsen-rio-grande-valley
Big Bend Ranch State Park|Presidio|29.470458|-103.957922|big-bend-ranch
Big Spring State Park|Big Spring|32.232288|-101.490728|big-spring
Blanco State Park|Blanco|30.093082|-98.423845|blanco
Bonham State Park|Bonham|33.546727|-96.144758|bonham
Brazos Bend State Park|Needville|29.371|-95.631921|brazos-bend
Buescher State Park|Smithville|30.039098|-97.158295|buescher
Caddo Lake State Park|Karnack|32.680233|-94.176361|caddo-lake
Caprock Canyons State Park|Quitaque|34.410296|-101.053264|caprock-canyons
Cedar Hill State Park|Cedar Hill|32.621721|-96.979087|cedar-hill
Choke Canyon State Park|Calliham|28.465773|-98.354195|choke-canyon
Cleburne State Park|Cleburne|32.252365|-97.549617|cleburne
Colorado Bend State Park|Bend|31.022965|-98.442401|colorado-bend
Cooper Lake State Park - Doctors Creek Unit|Cooper|33.3487|-95.663677|cooper-lake
Cooper Lake State Park - South Sulphur Unit|Sulphur Springs|33.28773|-95.65792|cooper-lake
Copper Breaks State Park|Quanah|34.112176|-99.743296|copper-breaks
Daingerfield State Park|Daingerfield|33.013|-94.690587|daingerfield
Davis Mountains State Park|Fort Davis|30.599103|-103.92945|davis-mountains
Devils River State Natural Area|Del Rio|29.939694|-100.970206|devils-river
Devil's Sinkhole State Natural Area|Rocksprings|30.015773|-100.208552|devils-sinkhole
Dinosaur Valley State Park|Glen Rose|32.246194|-97.813375|dinosaur-valley
Eisenhower State Park|Denison|33.810339|-96.599971|eisenhower
Enchanted Rock State Natural Area|Fredericksburg|30.496033|-98.819952|enchanted-rock
Estero Llano Grande State Park|Weslaco|26.126411|-97.956518|estero-llano-grande
Falcon State Park|Falcon Heights|26.582801|-99.142716|falcon
Fort Boggy State Park|Centerville|31.187372|-95.976646|fort-boggy
Fort Leaton State Historic Site|Presidio|29.542511|-104.326348|fort-leaton
Fort Parker State Park|Mexia|31.592347|-96.526655|fort-parker
Fort Richardson State Park|Jacksboro|33.206158|-98.156966|fort-richardson
Franklin Mountains State Park|El Paso|31.842388|-106.486444|franklin-mountains
Galveston Island State Park|Galveston|29.198755|-94.956212|galveston-island
Garner State Park|Concan|29.598887|-99.743981|garner
Goliad State Park|Goliad|28.656544|-97.387265|goliad
Goose Island State Park|Rockport|28.133503|-96.98428|goose-island
Government Canyon State Natural Area|San Antonio|29.549316|-98.764715|government-canyon
Guadalupe River State Park|Spring Branch|29.853084|-98.504463|guadalupe-river
Hill Country State Natural Area|Bandera|29.628034|-99.181086|hill-country
Honey Creek State Natural Area|Spring Branch|29.863258|-98.489913|honey-creek
Hueco Tanks State Park|El Paso|31.926453|-106.042437|hueco-tanks
Huntsville State Park|Huntsville|30.628404|-95.525921|huntsville
Inks Lake State Park|Burnet|30.737356|-98.369007|inks-lake
Kickapoo Cavern State Park|Brackettville|29.610016|-100.452465|kickapoo-cavern
Lake Arrowhead State Park|Wichita Falls|33.758578|-98.395201|lake-arrowhead
Lake Bob Sandlin State Park|Pittsburg|33.053955|-95.099155|lake-bob-sandlin
Lake Brownwood State Park|Lake Brownwood|31.856987|-99.028641|lake-brownwood
Lake Casa Blanca International State Park|Laredo|27.539343|-99.451383|lake-casa-blanca
Lake Colorado City State Park|Colorado City|32.318219|-100.936476|lake-colorado-city
Lake Corpus Christi State Park|Mathis|28.063101|-97.872178|lake-corpus-christi
Lake Livingston State Park|Livingston|30.656897|-95.001093|lake-livingston
Lake Mineral Wells State Park|Mineral Wells|32.812655|-98.043368|lake-mineral-wells
Lake Somerville State Park - Birch Creek Unit|Somerville|30.308582|-96.634692|lake-somerville
Lake Somerville State Park - Nails Creek Unit|Ledbetter|30.290719|-96.667214|lake-somerville
Lake Tawakoni State Park|Wills Point|32.841871|-95.993667|lake-tawakoni
Lake Whitney State Park|Whitney|31.931234|-97.356833|lake-whitney
Lockhart State Park|Lockhart|29.855409|-97.697742|lockhart
Longhorn Cavern State Park|Burnet|30.684441|-98.35097|longhorn-cavern
Lost Maples State Natural Area|Vanderpool|29.807719|-99.570697|lost-maples
Lyndon B. Johnson State Park|Stonewall|30.237656|-98.626279|lyndon-b-johnson
Martin Creek Lake State Park|Tatum|32.27795|-94.566051|martin-creek-lake
Martin Dies, Jr. State Park|Jasper|30.846627|-94.165869|martin-dies-jr
McKinney Falls State Park|Austin|30.180752|-97.722007|mckinney-falls
Meridian State Park|Meridian|31.890791|-97.697566|meridian
Mission Tejas State Park|Grapeland|31.542272|-95.232191|mission-tejas
Monahans Sandhills State Park|Monahans|31.618795|-102.812112|monahans-sandhills
Mother Neff State Park|Moody|31.321559|-97.46915|mother-neff
Mustang Island State Park|Corpus Christi|27.672162|-97.175309|mustang-island
Old Tunnel State Park|Fredericksburg|30.101079|-98.820704|old-tunnel
Palmetto State Park|Gonzales|29.596906|-97.58514|palmetto
Palo Duro Canyon State Park|Canyon|34.984709|-101.701867|palo-duro-canyon
Palo Pinto Mountains State Park|Strawn|32.535432|-98.556552|palo-pinto-mountains
Pedernales Falls State Park|Johnson City|30.308054|-98.257649|pedernales-falls
Possum Kingdom State Park|Caddo|32.873573|-98.559331|possum-kingdom
Powderhorn State Park|Port O'Connor|28.434172|-96.535221|powderhorn
Purtis Creek State Park|Eustace|32.353794|-95.993554|purtis-creek
Ray Roberts Lake State Park - Isle du Bois Unit|Pilot Point|33.365671|-97.01215|ray-roberts-lake
Ray Roberts Lake State Park - Johnson Branch Unit|Valley View|33.429802|-97.056449|ray-roberts-lake
Resaca de la Palma State Park|Olmito|25.996275|-97.5712694|resaca-de-la-palma
San Angelo State Park|San Angelo|31.463922|-100.508038|san-angelo
Sea Rim State Park|Sabine Pass|29.675539|-94.043525|sea-rim
Seminole Canyon State Park|Comstock|29.700094|-101.312875|seminole-canyon
Sheldon Lake State Park|Houston|29.857461|-95.160029|sheldon-lake
South Llano River State Park|Junction|30.445396|-99.804102|south-llano-river
Stephen F. Austin State Park|San Felipe|29.811982|-96.108059|stephen-f-austin
Tyler State Park|Tyler|32.48218|-95.283396|tyler
Village Creek State Park|Lumberton|30.250499|-94.1787|village-creek`;
  for (const line of sp.split('\n')) {
    const [n, c, la, lo, slug] = line.split('|');
    const base = 'https://tpwd.texas.gov/state-parks/' + slug;
    const m = [['Park maps', base + '/map', 'page'], ['Park page', base, 'page']];
    if (slug === 'big-bend-ranch') m.unshift(['Discovery map (unpaved roads)', base + '/maps/discovery-map/view', 'page']);
    P.push({ n, t: 'sp', c, co: '', la: +la, lo: +lo, s: TPWD, m, ohv: slug === 'big-bend-ranch' });
  }

  P.forEach((p, i) => { p.id = 'tx-' + p.n.toLowerCase().replace(/[^a-z0-9]+/g, '-'); p.st = 'TX'; });
  window.GRIP_MAPSDB = P;
})();
