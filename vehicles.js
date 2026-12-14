// Vehicle catalog for the Offroad mode guide.
// Equipment is a best match per trim and year; options vary, so the app lets people edit it.
// gate roles: two = 2WD, auto = on-demand/full-time open, high = 4WD high locked, low = 4WD low, n = neutral
window.TM_VEHICLES = (function () {
  const GATES = {
    parttime: { label: 'Part-time 4WD (2H / 4H / 4L)', gate: [['2H', 'two'], ['4H', 'high'], ['N', 'n'], ['4L', 'low']] },
    selectrac: { label: 'Selec-Trac (2H / 4H Auto / 4H Part-time / 4L)', gate: [['2H', 'two'], ['4H AUTO', 'auto'], ['4H PART-TIME', 'high'], ['N', 'n'], ['4L', 'low']] },
    fulltimeJeep: { label: 'Full-time 4WD (4H Auto / 4H Part-time / 4L)', gate: [['4H AUTO', 'auto'], ['4H PART-TIME', 'high'], ['N', 'n'], ['4L', 'low']] },
    auto4: { label: 'Auto 4WD (2H / 4A / 4H / 4L)', gate: [['2H', 'two'], ['4A', 'auto'], ['4H', 'high'], ['N', 'n'], ['4L', 'low']] },
    gm: { label: 'GM auto 4WD (2WD / Auto / 4HI / 4LO)', gate: [['2WD', 'two'], ['AUTO', 'auto'], ['4HI', 'high'], ['N', 'n'], ['4LO', 'low']] },
    ram: { label: 'Ram auto 4WD (2WD / 4WD Auto / 4WD Lock / 4WD Low)', gate: [['2WD', 'two'], ['4WD AUTO', 'auto'], ['4WD LOCK', 'high'], ['N', 'n'], ['4WD LOW', 'low']] },
    fulltime: { label: 'Full-time 4WD with center lock (4H / 4H Lock / 4L Lock)', gate: [['4H', 'auto'], ['4H LOCK', 'high'], ['N', 'n'], ['4L LOCK', 'low']] },
    hilo: { label: 'Full-time 4WD, high / low range', gate: [['HIGH', 'auto'], ['LOW', 'low']] },
    awd: { label: 'All-wheel drive (no low range)', gate: [['AWD', 'auto']] }
  };

  // terrain mode sets: which mode to pick for each situation
  const M = {
    goat5: { name: 'G.O.A.T. mode', def: 'Normal', sand: 'Sand', mud: 'Slippery', snow: 'Slippery', gravel: 'Normal' },
    goat7: { name: 'G.O.A.T. mode', def: 'Normal', sand: 'Sand', mud: 'Mud/Ruts', snow: 'Slippery', gravel: 'Normal', crawl: 'Rock Crawl' },
    goatWildtrak: { name: 'G.O.A.T. mode', def: 'Normal', sand: 'Sand', mud: 'Mud/Ruts', snow: 'Slippery', gravel: 'Normal', fast: 'Baja' },
    goatRaptor: { name: 'G.O.A.T. mode', def: 'Normal', sand: 'Sand', mud: 'Mud/Ruts', snow: 'Slippery', gravel: 'Normal', crawl: 'Rock Crawl', fast: 'Baja' },
    f150Raptor: { name: 'Drive mode', def: 'Normal', sand: 'Off-Road', mud: 'Off-Road', snow: 'Slippery', gravel: 'Normal', crawl: 'Rock Crawl', fast: 'Baja' },
    mts5: { name: 'Multi-Terrain Select', lowOnly: true, def: 'Off', sand: 'Mud & Sand', mud: 'Mud & Sand', snow: 'Mud & Sand', gravel: 'Loose Rock', crawl: 'Rock & Dirt' },
    colorado23: { name: 'Drive mode', def: 'Normal', sand: 'Off-Road', mud: 'Off-Road', snow: 'Normal', gravel: 'Off-Road', crawl: 'Terrain', fast: 'Baja' },
    colorado23tb: { name: 'Drive mode', def: 'Normal', sand: 'Off-Road', mud: 'Off-Road', snow: 'Normal', gravel: 'Off-Road', crawl: 'Terrain' },
    terrainResp: { name: 'Terrain Response', def: 'Comfort', sand: 'Sand', mud: 'Mud & Ruts', snow: 'Grass/Gravel/Snow', gravel: 'Grass/Gravel/Snow', crawl: 'Rock Crawl' },
    xmode: { name: 'X-Mode', def: 'Off', sand: 'Deep Snow/Mud', mud: 'Deep Snow/Mud', snow: 'Snow/Dirt', gravel: 'Snow/Dirt', crawl: 'Deep Snow/Mud' }
  };

  // equipment: tc gate, rear/front lockers, sway disconnect, orp (Off-Road+ style button), crawl (crawl/trail control name), modes, hdc
  const E = (tc, o = {}) => ({ tc, rear: false, front: false, sway: false, orp: null, crawl: null, modes: null, hdc: false, ...o });

  const C = {
    Jeep: {
      Gladiator: [
        { from: 2020, to: 2020, trims: {
          'Sport': E('parttime'), 'Sport S': E('parttime'), 'Overland': E('parttime'),
          'Mojave': E('parttime', { rear: true, orp: 'Off-Road+' }),
          'Rubicon': E('parttime', { rear: true, front: true, sway: true, crawl: 'Selec-Speed Control' })
        } },
        { from: 2021, to: 2026, trims: {
          'Sport': E('parttime'), 'Sport S': E('parttime'), 'Willys': E('parttime'), 'Overland': E('parttime'),
          'Mojave': E('parttime', { rear: true, orp: 'Off-Road+' }),
          'Rubicon': E('parttime', { rear: true, front: true, sway: true, orp: 'Off-Road+', crawl: 'Selec-Speed Control' })
        } }
      ],
      Wrangler: [
        { from: 2018, to: 2020, trims: {
          'Sport': E('parttime'), 'Sport S': E('parttime'), 'Willys': E('parttime'), 'Sahara': E('selectrac'),
          'Rubicon': E('parttime', { rear: true, front: true, sway: true, crawl: 'Selec-Speed Control' })
        } },
        { from: 2021, to: 2026, trims: {
          'Sport': E('parttime'), 'Sport S': E('parttime'), 'Willys': E('parttime'), 'Sahara': E('selectrac'),
          'Rubicon': E('parttime', { rear: true, front: true, sway: true, orp: 'Off-Road+', crawl: 'Selec-Speed Control' }),
          'Rubicon 4xe': E('parttime', { rear: true, front: true, sway: true, orp: 'Off-Road+', crawl: 'Selec-Speed Control' }),
          'Rubicon 392': E('fulltimeJeep', { rear: true, front: true, sway: true, orp: 'Off-Road+', crawl: 'Selec-Speed Control' })
        } }
      ]
    },
    Ford: {
      Bronco: [{ from: 2021, to: 2026, trims: {
        'Base': E('parttime', { modes: M.goat5 }), 'Big Bend': E('parttime', { modes: M.goat5 }),
        'Black Diamond': E('parttime', { rear: true, modes: M.goat7, crawl: 'Trail Control' }),
        'Outer Banks': E('auto4', { modes: M.goat5 }),
        'Badlands': E('auto4', { rear: true, front: true, sway: true, modes: M.goat7, crawl: 'Trail Control' }),
        'Wildtrak': E('auto4', { rear: true, front: true, modes: M.goatWildtrak, crawl: 'Trail Control' }),
        'Everglades': E('parttime', { rear: true, front: true, modes: M.goat7, crawl: 'Trail Control' }),
        'Raptor': E('auto4', { rear: true, front: true, sway: true, modes: M.goatRaptor, crawl: 'Trail Control' })
      } }],
      'Ranger': [{ from: 2024, to: 2026, trims: {
        'XL / XLT / Lariat 4x4': E('auto4'),
        'Raptor': E('auto4', { rear: true, front: true, modes: { name: 'Drive mode', def: 'Normal', sand: 'Sand', mud: 'Mud/Ruts', snow: 'Slippery', gravel: 'Normal', crawl: 'Rock Crawl', fast: 'Baja' }, crawl: 'Trail Control' })
      } }],
      'F-150': [{ from: 2021, to: 2026, trims: {
        'Raptor': E('auto4', { rear: true, modes: M.f150Raptor, crawl: 'Trail Control' }),
        'Tremor': E('auto4', { rear: true, crawl: 'Trail Control' })
      } }]
    },
    Toyota: {
      '4Runner': [
        { from: 2010, to: 2024, trims: {
          'SR5': E('parttime'), 'TRD Sport': E('parttime'), 'SR5 Premium': E('parttime'), 'Limited': E('fulltime'),
          'TRD Off-Road': E('parttime', { rear: true, modes: M.mts5, crawl: 'Crawl Control' }),
          'TRD Off-Road Premium': E('parttime', { rear: true, modes: M.mts5, crawl: 'Crawl Control' }),
          'TRD Pro': E('parttime', { rear: true, modes: M.mts5, crawl: 'Crawl Control' })
        } },
        { from: 2025, to: 2026, trims: {
          'SR5': E('parttime'), 'TRD Sport': E('parttime'), 'Limited': E('fulltime'), 'Platinum': E('fulltime'),
          'TRD Off-Road': E('parttime', { rear: true, modes: M.mts5, crawl: 'Crawl Control' }),
          'Trailhunter': E('fulltime', { rear: true, modes: M.mts5, crawl: 'Crawl Control' }),
          'TRD Pro': E('fulltime', { rear: true, modes: M.mts5, crawl: 'Crawl Control' })
        } }
      ],
      Tacoma: [
        { from: 2016, to: 2023, trims: {
          'SR 4x4': E('parttime'), 'SR5 4x4': E('parttime'), 'TRD Sport 4x4': E('parttime'),
          'TRD Off-Road': E('parttime', { rear: true, modes: M.mts5, crawl: 'Crawl Control' }),
          'TRD Pro': E('parttime', { rear: true, modes: M.mts5, crawl: 'Crawl Control' })
        } },
        { from: 2024, to: 2026, trims: {
          'SR5 4x4': E('parttime'), 'TRD Sport 4x4': E('parttime'),
          'TRD Off-Road': E('parttime', { rear: true, modes: M.mts5, crawl: 'Crawl Control' }),
          'Trailhunter': E('parttime', { rear: true, modes: M.mts5, crawl: 'Crawl Control' }),
          'TRD Pro': E('parttime', { rear: true, modes: M.mts5, crawl: 'Crawl Control' })
        } }
      ]
    },
    Chevrolet: {
      Colorado: [
        { from: 2017, to: 2022, trims: { 'Z71 4x4': E('gm', { hdc: true }), 'ZR2': E('gm', { rear: true, front: true, hdc: true }) } },
        { from: 2023, to: 2026, trims: { 'Z71': E('gm', { hdc: true }), 'Trail Boss': E('gm', { modes: M.colorado23tb, hdc: true }), 'ZR2': E('gm', { rear: true, front: true, modes: M.colorado23, hdc: true }) } }
      ]
    },
    Nissan: {
      Frontier: [{ from: 2022, to: 2026, trims: { 'SV 4x4': E('parttime', { hdc: true }), 'PRO-4X': E('parttime', { rear: true, hdc: true }) } }]
    },
    Ram: {
      '1500': [{ from: 2019, to: 2026, trims: { 'Big Horn 4x4': E('ram', { hdc: true }), 'Rebel': E('ram', { rear: true, hdc: true }) } }]
    },
    'Land Rover': {
      Defender: [{ from: 2020, to: 2026, trims: { '90 / 110 / 130': E('hilo', { modes: M.terrainResp, hdc: true }) } }]
    },
    Subaru: {
      Outback: [{ from: 2022, to: 2026, trims: { 'Wilderness': E('awd', { modes: M.xmode, hdc: true }) } }],
      Forester: [{ from: 2022, to: 2026, trims: { 'Wilderness': E('awd', { modes: M.xmode, hdc: true }) } }],
      Crosstrek: [{ from: 2024, to: 2026, trims: { 'Wilderness': E('awd', { modes: M.xmode, hdc: true }) } }]
    }
  };
  return { GATES, M, E, C };
})();
