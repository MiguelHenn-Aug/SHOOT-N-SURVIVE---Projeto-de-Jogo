// Efeitos sonoros em estilo 8 bits, sintetizados com Web Audio (sem arquivos de audio).
// Nada aqui toca no DOM ou cria AudioContext durante o carregamento.

const SFX_LIMITS = Object.freeze({ maxVoices: 24, headroom: 0.75, cullMarginPx: 240, jitterCents: 15, maxRecipeSec: 2.4, defaultVolume: 0.6 });

const SFX_RECIPES = (() => {
    // camada: forma de onda, frequencia inicial, final (0 = fixa), duracao (s), volume, extras
    const L = (w, f, to, t, v, extra) => Object.assign({ w, f, to: to || f, t, v, d: 0, a: 0.004 }, extra);
    // receita: prioridade, intervalo minimo (ms), vozes simultaneas, camadas, extras
    const R = (prio, throttleMs, maxVoices, layers, extra) => Object.assign({ prio, throttleMs, maxVoices, cull: false, ui: false, layers }, extra);
    const cull = { cull: true };
    const boss = (...layers) => R(3, 0, 4, layers);

    const recipes = {
        // ---------- combate ----------
        shot_p1: R(1, 55, 2, [L('p25', 1320, 440, 0.07, 0.16)]),
        shot_p2: R(1, 55, 2, [L('p12', 1100, 370, 0.07, 0.16)]),
        dry_fire: R(0, 450, 1, [L('sq', 180, 0, 0.03, 0.13), L('sq', 140, 0, 0.03, 0.13, { d: 0.05 })]),
        enemy_shot: R(1, 70, 3, [L('p12', 700, 280, 0.08, 0.17), L('noise', 1000, 0, 0.04, 0.08, { hp: 2500 })], cull),
        enemy_shot_heavy: R(1, 120, 2, [L('sq', 260, 90, 0.14, 0.18), L('noise', 1000, 0, 0.1, 0.12, { lp: 1500 })], cull),
        enemy_shot_spread: R(1, 90, 2, [L('p12', 820, 330, 0.06, 0.15, { rep: 3, every: 0.03 })], cull),
        enemy_shot_burst: R(1, 90, 2, [L('p25', 900, 450, 0.04, 0.14, { rep: 5, every: 0.025 })], cull),
        enemy_stomp: R(1, 250, 2, [L('noise', 1000, 0, 0.2, 0.2, { lp: 500 }), L('tri', 90, 40, 0.18, 0.22)], cull),
        boss_ring_shot: R(1, 200, 1, [L('saw', 220, 110, 0.2, 0.14), L('noise', 1000, 0, 0.1, 0.08, { lp: 1500 })]),
        enemy_hit: R(0, 45, 3, [L('noise', 1000, 0, 0.04, 0.12, { lp: 3500 }), L('sq', 330, 160, 0.05, 0.08)], cull),
        enemy_die: R(1, 50, 3, [L('noise', 1000, 0, 0.12, 0.16, { lp: 2400 }), L('sq', 520, 90, 0.11, 0.1)], cull),
        boss_hit: R(1, 80, 2, [L('tri', 150, 70, 0.09, 0.22), L('noise', 1000, 0, 0.06, 0.1, { lp: 1200 })]),
        boss_hit_shielded: R(1, 110, 1, [L('metal', 1000, 0, 0.06, 0.12, { hp: 2000 }), L('sq', 1760, 1500, 0.05, 0.07)]),
        immune_hit: R(1, 120, 1, [L('tri', 2093, 0, 0.05, 0.17), L('tri', 2637, 0, 0.07, 0.15, { d: 0.04 })]),
        shield_break: R(2, 40, 3, [L('metal', 1000, 0, 0.14, 0.2, { hp: 1500 }), L('sq', 1568, 0, 0.16, 0.12, { arp: [0, -5, -12], step: 0.04 })], cull),
        proj_block: R(1, 70, 2, [L('tri', 1760, 880, 0.04, 0.18)], cull),
        meteor_hit: R(1, 60, 3, [L('noise', 1000, 0, 0.18, 0.16, { lp: 900 }), L('tri', 110, 55, 0.15, 0.14)], cull),
        // ---------- jogadores ----------
        player_hurt: R(3, 120, 2, [L('sq', 440, 110, 0.18, 0.26), L('noise', 1000, 0, 0.12, 0.18, { lp: 2000 })]),
        player_hurt_armored: R(3, 120, 2, [L('tri', 330, 165, 0.12, 0.2), L('metal', 1000, 0, 0.06, 0.1, { hp: 2500 })]),
        gd_shield_block: R(2, 160, 1, [L('tri', 1046, 1318, 0.06, 0.18)]),
        player_downed: R(3, 0, 2, [L('sq', 523, 65, 0.6, 0.24, { arp: [0, -1, -2, -3], step: 0.15 }), L('noise', 1000, 0, 0.35, 0.14, { lp: 900 })]),
        player_defeat: R(3, 0, 1, [L('saw', 392, 49, 0.9, 0.22), L('noise', 1000, 0, 0.6, 0.18, { lp: 700 })]),
        player_revive: R(3, 0, 2, [L('p25', 523, 0, 0.36, 0.18, { arp: [0, 4, 7, 12], step: 0.07 }), L('tri', 1046, 2093, 0.3, 0.1, { d: 0.1 })]),
        revive_tick: R(1, 300, 1, [L('tri', 660, 0, 0.05, 0.17)]),
        level_up: R(2, 0, 1, [L('p25', 659, 0, 0.4, 0.16, { arp: [0, 4, 7, 12, 16], step: 0.06 })]),
        pickup_ammo: R(1, 80, 2, [L('sq', 880, 1320, 0.06, 0.12), L('sq', 1320, 0, 0.05, 0.1, { d: 0.06 })]),
        ui_preview: R(0, 120, 1, [L('p25', 988, 0, 0.06, 0.15)], { ui: true }),
        ui_move: R(0, 40, 1, [L('p25', 1320, 0, 0.03, 0.14)], { ui: true }),
        ui_confirm: R(1, 80, 1, [L('p25', 880, 0, 0.1, 0.16, { arp: [0, 7], step: 0.05 })], { ui: true }),
        ui_back: R(1, 80, 1, [L('p25', 988, 0, 0.1, 0.15, { arp: [0, -5], step: 0.05 })], { ui: true }),
        ui_toggle: R(1, 80, 1, [L('sq', 830, 0, 0.06, 0.13)], { ui: true }),
        ui_toggle_on: R(1, 80, 1, [L('sq', 660, 990, 0.06, 0.13)], { ui: true }),
        ui_toggle_off: R(1, 80, 1, [L('sq', 990, 660, 0.06, 0.13)], { ui: true }),
        ui_tick: R(0, 60, 1, [L('tri', 1760, 0, 0.025, 0.17)], { ui: true }),
        ui_select: R(1, 60, 1, [L('sq', 1046, 0, 0.04, 0.12), L('sq', 1568, 0, 0.05, 0.12, { d: 0.04 })], { ui: true }),
        ui_pick: R(2, 150, 1, [L('p25', 523, 0, 0.24, 0.16, { arp: [0, 4, 7, 12], step: 0.05 }), L('noise', 1000, 0, 0.08, 0.08, { hp: 4000 })], { ui: true }),
        ui_card: R(0, 60, 1, [L('noise', 1000, 0, 0.05, 0.1, { hp: 3000 }), L('tri', 660, 1320, 0.05, 0.16)], { ui: true }),
        ui_pause: R(2, 120, 1, [L('p25', 1046, 0, 0.18, 0.15, { arp: [0, -5, -12], step: 0.06 })], { ui: true }),
        ui_resume: R(2, 120, 1, [L('p25', 523, 0, 0.18, 0.15, { arp: [0, 7, 12], step: 0.06 })], { ui: true }),
        ui_start: R(2, 150, 1, [L('p25', 523, 0, 0.36, 0.16, { arp: [0, 4, 7, 12, 16, 19], step: 0.06 })], { ui: true }),
        ui_end_session: R(2, 0, 1, [L('sq', 440, 110, 0.3, 0.14)], { ui: true }),
        summon_pop: R(1, 60, 2, [L('sq', 700, 200, 0.07, 0.14)], cull),
        // ---------- habilidades especiais ----------
        ab_push: R(2, 30, 3, [L('tri', 90, 220, 0.22, 0.24), L('noise', 1000, 0, 0.25, 0.12, { lp: 600 })]),
        ab_plasma_fire: R(2, 30, 3, [L('saw', 220, 660, 0.14, 0.14), L('noise', 1000, 0, 0.1, 0.08, { lp: 3000 })]),
        ab_plasma_boom: R(2, 80, 3, [L('noise', 1000, 0, 0.35, 0.22, { lp: 1400 }), L('sq', 120, 40, 0.3, 0.16)]),
        ab_lethal: R(2, 30, 3, [L('p12', 2400, 600, 0.18, 0.16), L('sin', 1200, 300, 0.25, 0.12)]),
        ab_zap: R(2, 30, 3, [L('sq', 1800, 900, 0.12, 0.12, { vib: { rate: 40, depth: 200 } }), L('noise', 1000, 0, 0.1, 0.08, { hp: 4000 })]),
        ab_zap_chain: R(2, 40, 3, [L('sq', 1400, 1000, 0.05, 0.14)]),
        ab_boomerang_throw: R(2, 120, 2, [L('tri', 300, 600, 0.16, 0.2, { vib: { rate: 18, depth: 80 } })]),
        ab_boomerang_catch: R(2, 30, 2, [L('sq', 1046, 0, 0.04, 0.14), L('sq', 1568, 0, 0.05, 0.14, { d: 0.04 })]),
        ab_boomerang_blast: R(2, 70, 3, [L('noise', 1000, 0, 0.15, 0.14, { lp: 2200 })]),
        ab_grenade_throw: R(2, 30, 3, [L('tri', 500, 900, 0.12, 0.2)]),
        ab_vortex: R(2, 30, 3, [L('noise', 1000, 0, 0.9, 0.16, { lp: 500 }), L('sin', 110, 220, 0.9, 0.12, { vib: { rate: 6, depth: 60 } })]),
        ab_orb: R(2, 30, 3, [L('sin', 80, 160, 0.5, 0.2, { vib: { rate: 5, depth: 40 } }), L('p25', 330, 165, 0.3, 0.08)]),
        ab_orb_meteor: R(2, 200, 2, [L('noise', 1000, 0, 0.2, 0.12, { lp: 1200 })]),
        ab_slash: R(2, 30, 3, [L('noise', 1000, 0, 0.14, 0.18, { hp: 2500 }), L('saw', 1600, 400, 0.12, 0.1)]),
        ab_slash_deflect: R(2, 80, 2, [L('tri', 1975, 2637, 0.06, 0.2)]),
        ab_push_release: R(2, 80, 2, [L('noise', 1000, 0, 0.2, 0.18, { lp: 900 }), L('sq', 330, 110, 0.16, 0.14)]),
        ab_orb_grab: R(1, 120, 2, [L('sin', 300, 600, 0.08, 0.18, { vib: { rate: 20, depth: 80 } })], cull),
        ab_orb_release: R(2, 80, 2, [L('noise', 1000, 0, 0.25, 0.16, { lp: 1200 }), L('sin', 160, 60, 0.25, 0.18)]),
        ab_vortex_pulse: R(1, 450, 2, [L('noise', 1000, 0, 0.3, 0.14, { lp: 450, a: 0.08 })], cull),
        ab_burn_tick: R(1, 400, 2, [L('noise', 1000, 0, 0.12, 0.13, { hp: 1800 })], cull),
        ab_boomerang_turn: R(1, 150, 2, [L('tri', 600, 300, 0.08, 0.17)], cull),
        ab_lethal_pierce: R(1, 60, 2, [L('p12', 1800, 1200, 0.04, 0.13)], cull),
        // ---------- lendarias ----------
        lg_venom_shot: R(1, 55, 2, [L('p25', 900, 300, 0.09, 0.16), L('noise', 1000, 0, 0.08, 0.08, { lp: 1800 })]),
        lg_venom_pool: R(2, 60, 2, [L('sq', 200, 0, 0.3, 0.16, { arp: [0, 3, -2, 5], step: 0.06 }), L('noise', 1000, 0, 0.2, 0.12, { lp: 600 })]),
        lg_ricochet: R(2, 50, 2, [L('tri', 2637, 1760, 0.06, 0.2), L('p12', 1760, 0, 0.04, 0.12, { d: 0.03 })]),
        lg_clone_shot: R(1, 55, 2, [L('p12', 660, 330, 0.07, 0.13, { d: 0.02 })]),
        lg_speedy_up: R(2, 200, 1, [L('p25', 880, 1320, 0.1, 0.14)]),
        lg_speedy_max: R(2, 0, 1, [L('p25', 880, 0, 0.24, 0.14, { arp: [0, 4, 7, 12], step: 0.05 })]),
        lg_potentializer: R(2, 0, 1, [L('sq', 220, 880, 0.25, 0.15), L('tri', 1760, 0, 0.15, 0.14, { d: 0.2 })]),
        lg_bomb_pop: R(2, 50, 2, [L('noise', 1000, 0, 0.09, 0.12, { lp: 2500 }), L('sq', 200, 80, 0.08, 0.08)], cull),
        lg_ammo_collect: R(1, 90, 2, [L('sq', 1320, 1760, 0.05, 0.12)], cull),
        lg_acquire: R(2, 0, 1, [L('p25', 523, 0, 0.6, 0.16, { arp: [0, 4, 7, 12, 7, 12, 16, 19], step: 0.07 })]),
        // ---------- bugigangas (habilidades ativas) ----------
        gd_impulse: R(3, 0, 2, [L('noise', 1000, 0, 0.3, 0.18, { hp: 800 }), L('sq', 220, 880, 0.2, 0.14)]),
        gd_repair: R(3, 0, 2, [L('tri', 523, 0, 0.5, 0.18, { arp: [0, 4, 7, 12, 16], step: 0.08 }), L('sin', 1046, 0, 0.4, 0.08, { d: 0.1, vib: { rate: 7, depth: 30 } })]),
        gd_asteroid: R(3, 0, 2, [L('noise', 1000, 0, 0.7, 0.22, { lp: 300 }), L('tri', 65, 45, 0.6, 0.18)]),
        gd_asteroid_block: R(1, 70, 2, [L('noise', 1000, 0, 0.08, 0.14, { lp: 1800 }), L('tri', 220, 110, 0.07, 0.18)], cull),
        gd_asteroid_wave: R(2, 300, 2, [L('noise', 1000, 0, 0.18, 0.12, { lp: 700 })]),
        // tempo parado: queda grave, sopro e um "tic-tac"; no fim, o som volta ao contrario
        gd_temporal: R(3, 0, 2, [L('sin', 1760, 110, 0.45, 0.18), L('noise', 1000, 0, 0.4, 0.15, { lp: 700 }),
            L('saw', 220, 55, 0.6, 0.11, { d: 0.05, vib: { rate: 6, depth: 40 } }),
            L('metal', 1000, 0, 0.04, 0.16, { hp: 3500, d: 0.6 }), L('tri', 1760, 0, 0.04, 0.15, { d: 1.1 })]),
        gd_temporal_tick: R(1, 400, 1, [L('metal', 1000, 0, 0.03, 0.13, { hp: 3500 }), L('tri', 1320, 0, 0.03, 0.12)]),
        gd_temporal_end: R(3, 0, 2, [L('noise', 1000, 0, 0.35, 0.13, { lp: 1200, a: 0.25 }), L('sin', 110, 1760, 0.45, 0.18, { d: 0.1 }),
            L('tri', 523, 0, 0.3, 0.14, { arp: [0, 7, 12], step: 0.06, d: 0.35 })]),
        gd_impulse_end: R(2, 0, 1, [L('sq', 880, 330, 0.12, 0.12)]),
        gd_repair_end: R(2, 0, 1, [L('tri', 1046, 523, 0.2, 0.16)]),
        gd_asteroid_end: R(2, 0, 1, [L('noise', 1000, 0, 0.3, 0.14, { lp: 500 }), L('tri', 90, 45, 0.25, 0.18)]),
        gd_denied: R(2, 250, 1, [L('sq', 150, 0, 0.06, 0.13), L('sq', 110, 0, 0.08, 0.13, { d: 0.07 })]),

        // ---------- chefes: avisos ----------
        bs_summon_tele: boss(L('p25', 330, 0, 0.6, 0.16, { arp: [0, 7, 12, 7, 12, 19], step: 0.1 })),
        bs_charge: boss(L('sq', 220, 1760, 0.7, 0.14)),
        bs_pylon_tele: boss(L('tri', 110, 220, 0.9, 0.18, { vib: { rate: 10, depth: 50 } })),
        bs_lockon: boss(L('sq', 1200, 0, 0.05, 0.14, { rep: 5, every: 0.17 })),
        bs_fade_out: boss(L('noise', 1000, 0, 0.55, 0.14, { hp: 1500 }), L('sin', 880, 220, 0.5, 0.08)),
        bs_mark_tick: boss(L('tri', 1760, 0, 0.04, 0.17, { rep: 4, every: 0.18 })),
        bs_chain_rattle: boss(L('metal', 1000, 0, 0.03, 0.12, { hp: 3000, rep: 6, every: 0.1 })),
        bs_broadside: boss(L('noise', 1000, 0, 0.1, 0.2, { lp: 900, rep: 6, every: 0.15 }), L('tri', 90, 50, 0.1, 0.18, { rep: 6, every: 0.15 })),
        bs_rev: boss(L('saw', 55, 220, 0.85, 0.2)),
        bs_rev_short: boss(L('saw', 110, 220, 0.5, 0.18)),
        bs_tractor_tele: boss(L('sin', 200, 400, 0.85, 0.16, { vib: { rate: 8, depth: 100 } })),
        bs_rings_tele: boss(L('tri', 330, 660, 0.65, 0.14, { vib: { rate: 12, depth: 60 } })),
        bs_brood_tele: boss(L('noise', 1000, 0, 0.7, 0.16, { lp: 400 }), L('sq', 90, 140, 0.6, 0.1)),
        bs_sonar: boss(L('sin', 1320, 0, 0.25, 0.14), L('sin', 1320, 0, 0.25, 0.06, { d: 0.35 }), L('sin', 1320, 0, 0.25, 0.03, { d: 0.7 })),
        bs_net_throw: boss(L('noise', 1000, 0, 0.15, 0.12, { hp: 1200, rep: 3, every: 0.15 })),
        bs_beam_charge: boss(L('saw', 110, 880, 1.15, 0.14), L('noise', 1000, 0, 1, 0.04, { hp: 5000 })),
        bs_rift_open: boss(L('noise', 1000, 0, 0.8, 0.16, { lp: 3000, a: 0.7 }), L('sin', 60, 120, 0.8, 0.12)),
        bs_blade_raise: boss(L('metal', 1000, 0, 0.55, 0.13, { hp: 3000, a: 0.5 }), L('sq', 600, 1200, 0.55, 0.13)),
        bs_pool_tele: boss(L('sq', 120, 0, 0.7, 0.13, { arp: [0, 3, 0, 5, 0, 7], step: 0.11 })),
        // ---------- chefes: execucao ----------
        bs_summon_pop: boss(L('sq', 660, 1320, 0.06, 0.14, { rep: 3, every: 0.07 })),
        bs_spiral_burst: boss(L('noise', 1000, 0, 0.12, 0.12, { hp: 3000 })),
        bs_spiral_tick: R(2, 70, 2, [L('p12', 990, 660, 0.04, 0.13)]),
        bs_pylon_deploy: boss(L('metal', 1000, 0, 0.12, 0.2, { lp: 4000, rep: 2, every: 0.1 }), L('sq', 440, 880, 0.25, 0.1, { d: 0.05 })),
        bs_cannon_fire: boss(L('saw', 110, 55, 0.45, 0.24), L('noise', 1000, 0, 0.45, 0.2, { lp: 3000 })),
        bs_shadow_slash: boss(L('noise', 1000, 0, 0.12, 0.26, { hp: 3000 }), L('saw', 1200, 200, 0.15, 0.14)),
        bs_hook_throw: boss(L('noise', 1000, 0, 0.2, 0.14, { hp: 2000 }), L('metal', 1000, 0, 0.03, 0.1, { hp: 4000, rep: 4, every: 0.05 })),
        bs_dash: boss(L('noise', 1000, 0, 0.45, 0.2, { lp: 1500 })),
        bs_slam: boss(L('noise', 1000, 0, 0.45, 0.28, { lp: 700 }), L('tri', 80, 30, 0.4, 0.24)),
        bs_tractor_hum: boss(L('sq', 110, 0, 1.4, 0.1, { vib: { rate: 6, depth: 40 } }), L('sin', 220, 180, 1.4, 0.08)),
        bs_ring_pulse: boss(L('sq', 440, 220, 0.12, 0.14)),
        bs_egg_lay: boss(L('sq', 300, 150, 0.08, 0.14, { rep: 3, every: 0.09 })),
        bs_lock: boss(L('sq', 1760, 0, 0.05, 0.14, { rep: 4, every: 0.1 })),
        bs_snipe: boss(L('noise', 1000, 0, 0.2, 0.28, { hp: 1000 }), L('saw', 2400, 300, 0.12, 0.14)),
        bs_net_land: boss(L('metal', 1000, 0, 0.05, 0.14, { hp: 2000, rep: 3, every: 0.06 })),
        bs_beam_sweep: boss(L('saw', 220, 0, 1.5, 0.12, { vib: { rate: 20, depth: 30 } }), L('noise', 1000, 0, 1.5, 0.08, { lp: 2500 })),
        bs_vanish: boss(L('sin', 1200, 150, 0.3, 0.18)),
        bs_blink_land: boss(L('noise', 1000, 0, 0.35, 0.26, { lp: 1200 }), L('tri', 150, 40, 0.3, 0.2)),
        bs_blade_throw: boss(L('noise', 1000, 0, 0.08, 0.14, { hp: 2500, rep: 5, every: 0.04 })),
        // ---------- chefes: perigos e invocacoes ----------
        bs_zone_whistle: R(3, 100, 3, [L('sin', 1800, 500, 1, 0.16)]),
        bs_zone_boom: R(3, 60, 3, [L('noise', 1000, 0, 0.4, 0.24, { lp: 1000 }), L('sq', 100, 35, 0.35, 0.16)]),
        bs_trap_snap: boss(L('metal', 1000, 0, 0.12, 0.24, { hp: 1500 }), L('sq', 880, 220, 0.1, 0.12)),
        bs_pool_open: R(3, 60, 2, [L('noise', 1000, 0, 0.4, 0.16, { lp: 350 }), L('sin', 80, 40, 0.35, 0.14)]),
        bs_hatch: R(2, 80, 2, [L('noise', 1000, 0, 0.08, 0.14, { lp: 2500 }), L('sq', 400, 800, 0.1, 0.1)]),
        bs_pylon_down: R(2, 80, 2, [L('sq', 880, 110, 0.3, 0.14), L('noise', 1000, 0, 0.15, 0.1, { lp: 2000 })]),
        bs_hook_steal: boss(L('sq', 1318, 0, 0.3, 0.14, { arp: [0, -3, -7, -12], step: 0.06 })),
        // ---------- camadas que diferenciam habilidades parecidas ----------
        bs_layer_chains: boss(L('metal', 1000, 0, 0.03, 0.1, { hp: 3500, rep: 5, every: 0.12 })),
        bs_layer_growl: boss(L('saw', 70, 55, 0.7, 0.14, { vib: { rate: 22, depth: 150 } }), L('noise', 1000, 0, 0.7, 0.12, { lp: 500 })),
        bs_layer_ufo: boss(L('sin', 600, 0, 0.8, 0.08, { vib: { rate: 9, depth: 300 } })),
        bs_layer_choir: boss(L('tri', 220, 0, 0.9, 0.08, { arp: [0, 7, 12], step: 0.3 })),
        bs_layer_chaos: boss(L('saw', 55, 41, 0.9, 0.12, { vib: { rate: 3, depth: 50 } }), L('noise', 1000, 0, 0.9, 0.1, { lp: 300 })),
        // ---------- chefe final e derrotas ----------
        chaos_phase: boss(L('noise', 1000, 0, 1.2, 0.3, { lp: 800 }), L('saw', 220, 27, 1.4, 0.22), L('sq', 110, 0, 1, 0.1, { d: 0.3, arp: [0, 3, 7], step: 0.2 })),
        chaos_phase_2: boss(L('noise', 1000, 0, 1.2, 0.3, { lp: 800 }), L('saw', 220, 27, 1.4, 0.22), L('sq', 110, 0, 1, 0.1, { d: 0.3, arp: [0, 3, 6, 9], step: 0.14 })),
        chaos_echo: boss(L('noise', 1000, 0, 1, 0.16, { lp: 2000, a: 0.8 }), L('saw', 70, 55, 0.9, 0.14, { vib: { rate: 22, depth: 150 } })),
        chaos_echo_defeat: boss(L('sin', 600, 80, 0.6, 0.17), L('noise', 1000, 0, 0.4, 0.1, { lp: 1500 })),
        chaos_defeat: boss(L('noise', 1000, 0, 2, 0.3, { lp: 500 }), L('saw', 110, 20, 2.2, 0.22)),
        victory: boss(L('p25', 523, 0, 1.2, 0.18, { arp: [0, 4, 7, 12, 7, 12, 16, 19, 24], step: 0.12 }), L('tri', 131, 0, 1.2, 0.14, { arp: [0, 0, 5, 7], step: 0.3 })),
        boss_defeat_rumble: boss(L('noise', 1000, 0, 1, 0.26, { lp: 600 }), L('tri', 70, 30, 1, 0.2)),
        boss_pop: boss(L('noise', 1000, 0, 0.6, 0.32, { lp: 2500 }), L('sq', 160, 30, 0.55, 0.22)),
        bd_mech: boss(L('sq', 1500, 100, 0.5, 0.13, { vib: { rate: 30, depth: 400 } })),
        bd_humanoid: boss(L('sq', 600, 150, 0.6, 0.12)),
        bd_alien: boss(L('sin', 900, 200, 0.7, 0.14, { vib: { rate: 10, depth: 300 } })),
        bd_beast: boss(L('saw', 300, 60, 0.8, 0.16, { vib: { rate: 14, depth: 120 } })),
        bd_void: boss(L('noise', 1000, 0, 0.8, 0.14, { hp: 800, a: 0.6 }), L('sin', 200, 40, 0.8, 0.12))
    };
    Object.values(recipes).forEach((recipe) => { recipe.layers.forEach(Object.freeze); Object.freeze(recipe.layers); Object.freeze(recipe); });
    return Object.freeze(recipes);
})();

// Duracao total de uma receita, em segundos
function getSfxDuration(recipe) {
    return Math.max(...recipe.layers.map((l) => l.d + ((l.rep || 1) - 1) * (l.every || 0) + l.t));
}

const Sfx = (() => {
    let ctx = null;
    let master = null;
    let gameBus = null;
    let uiBus = null;
    let noiseBuffer = null;
    let metalBuffer = null;
    const waves = {};
    let volume = SFX_LIMITS.defaultVolume;
    let enabled = true;
    let paused = false;
    let voices = [];
    let lastPlayed = {};
    const stats = { played: 0, throttled: 0, dropped: 0, stolen: 0 };

    const getCtor = () => (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) || null;

    function makeNoise(metal) {
        const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let register = 1;
        let held = 0;
        for (let i = 0; i < data.length; i++) {
            if (!metal) { data[i] = Math.random() * 2 - 1; continue; }
            if (i % 4 === 0) {
                const bit = (register ^ (register >> 6)) & 1;
                register = (register >> 1) | (bit << 14);
                held = register & 1 ? 1 : -1;
            }
            data[i] = held;
        }
        return buffer;
    }

    function makePulse(duty) {
        const size = 32;
        const real = new Float32Array(size);
        const imag = new Float32Array(size);
        for (let n = 1; n < size; n++) {
            real[n] = (2 / (n * Math.PI)) * Math.sin(2 * Math.PI * n * duty);
            imag[n] = (2 / (n * Math.PI)) * (1 - Math.cos(2 * Math.PI * n * duty));
        }
        return ctx.createPeriodicWave(real, imag);
    }

    function applyMasterGain() {
        if (master) master.gain.value = enabled ? volume * SFX_LIMITS.headroom : 0;
    }

    function build() {
        const Ctor = getCtor();
        if (!Ctor) return false;
        try {
            ctx = new Ctor();
            master = ctx.createGain();
            let output = ctx.destination;
            if (ctx.createDynamicsCompressor) {
                output = ctx.createDynamicsCompressor();
                output.connect(ctx.destination);
            }
            master.connect(output);
            gameBus = ctx.createGain();
            uiBus = ctx.createGain();
            gameBus.gain.value = paused ? 0 : 1;
            gameBus.connect(master);
            uiBus.connect(master);
            noiseBuffer = makeNoise(false);
            metalBuffer = makeNoise(true);
            waves.p25 = makePulse(0.25);
            waves.p12 = makePulse(0.125);
            applyMasterGain();
            return true;
        } catch (error) {
            ctx = null;
            if (typeof debugLog === 'function') debugLog('Web Audio indisponivel', error);
            return false;
        }
    }

    // Cria o AudioContext (precisa ser chamado a partir de um gesto do usuario)
    function unlock() {
        if (!enabled) return false;
        if (!ctx && !build()) return false;
        if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
        return true;
    }

    function scheduleLayer(layer, start, ratio, level, output, nodes) {
        const end = start + layer.t;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(Math.max(0.0001, layer.v * level), start + Math.min(layer.a, layer.t * 0.9));
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        gain.connect(output);

        let source;
        let input = gain;
        if (layer.w === 'noise' || layer.w === 'metal') {
            source = ctx.createBufferSource();
            source.buffer = layer.w === 'noise' ? noiseBuffer : metalBuffer;
            source.loop = true;
            if (layer.lp || layer.hp) {
                const filter = ctx.createBiquadFilter();
                filter.type = layer.lp ? 'lowpass' : 'highpass';
                filter.frequency.value = (layer.lp || layer.hp) * ratio;
                filter.connect(gain);
                input = filter;
            }
        } else {
            source = ctx.createOscillator();
            if (waves[layer.w]) source.setPeriodicWave(waves[layer.w]);
            else source.type = { sq: 'square', tri: 'triangle', saw: 'sawtooth', sin: 'sine' }[layer.w] || 'square';
            const base = layer.f * ratio;
            source.frequency.setValueAtTime(base, start);
            if (layer.arp) {
                for (let i = 0; i * layer.step < layer.t; i++) {
                    source.frequency.setValueAtTime(base * Math.pow(2, layer.arp[i % layer.arp.length] / 12), start + i * layer.step);
                }
            } else if (layer.to !== layer.f) {
                source.frequency.exponentialRampToValueAtTime(Math.max(1, layer.to * ratio), end);
            }
            source.detune.value = (Math.random() * 2 - 1) * SFX_LIMITS.jitterCents;
            if (layer.vib) {
                const lfo = ctx.createOscillator();
                const depth = ctx.createGain();
                lfo.frequency.value = layer.vib.rate;
                depth.gain.value = layer.vib.depth;
                lfo.connect(depth);
                depth.connect(source.detune);
                lfo.start(start);
                lfo.stop(end);
                nodes.push(lfo);
            }
        }
        source.connect(input);
        source.start(start);
        source.stop(end);
        nodes.push(source);
    }

    function stopVoice(voice) {
        voice.nodes.forEach((node) => { try { node.stop(); } catch (error) { /* ja parado */ } });
    }

    function play(id, opts = {}) {
        const recipe = SFX_RECIPES[id];
        if (!enabled || volume <= 0 || !recipe) return false;
        if (paused && !recipe.ui) return false;
        if (!ctx || (ctx.state && ctx.state !== 'running')) return false;
        const now = ctx.currentTime;
        voices = voices.filter((voice) => voice.end > now);
        if (lastPlayed[id] !== undefined && (now - lastPlayed[id]) * 1000 < recipe.throttleMs) { stats.throttled++; return false; }
        if (voices.filter((voice) => voice.id === id).length >= recipe.maxVoices) { stats.dropped++; return false; }
        if (voices.length >= SFX_LIMITS.maxVoices) {
            const victim = voices.reduce((low, voice) => (voice.prio < low.prio ? voice : low), voices[0]);
            if (victim.prio >= recipe.prio) { stats.dropped++; return false; }
            stopVoice(victim);
            voices.splice(voices.indexOf(victim), 1);
            stats.stolen++;
        }
        const nodes = [];
        try {
            let output = recipe.ui ? uiBus : gameBus;
            if (opts.pan && ctx.createStereoPanner) {
                const panner = ctx.createStereoPanner();
                panner.pan.value = Math.max(-1, Math.min(1, opts.pan));
                panner.connect(output);
                output = panner;
            }
            const ratio = Math.pow(2, (opts.pitch || 0) / 12);
            const level = opts.vol === undefined ? 1 : Math.max(0, Math.min(1.5, opts.vol));
            for (const layer of recipe.layers) {
                for (let i = 0; i < (layer.rep || 1); i++) {
                    scheduleLayer(layer, now + 0.005 + layer.d + i * (layer.every || 0), ratio, level, output, nodes);
                }
            }
        } catch (error) {
            if (typeof debugLog === 'function') debugLog('Falha ao tocar efeito', id, error);
            return false;
        }
        lastPlayed[id] = now;
        voices.push({ id, ui: recipe.ui, prio: recipe.prio, end: now + getSfxDuration(recipe) + 0.02, nodes });
        stats.played++;
        return true;
    }

    // Som posicionado: sons "cull" sao ignorados fora da tela; o pan segue a posicao
    function playAt(id, x, y, opts = {}) {
        const recipe = SFX_RECIPES[id];
        if (!recipe) return false;
        const left = window.viewLeft;
        const right = window.viewRight;
        if (typeof left === 'number' && typeof right === 'number' && right > left) {
            const m = SFX_LIMITS.cullMarginPx;
            if (recipe.cull && (x < left - m || x > right + m || y < window.viewTop - m || y > window.viewBottom + m)) return false;
            const half = (right - left) / 2;
            const pan = Math.max(-1, Math.min(1, (x - left - half) / half)) * 0.6;
            return api.play(id, Object.assign({ pan }, opts));
        }
        return api.play(id, opts);
    }

    function stopAll() {
        voices.forEach(stopVoice);
        voices = [];
    }

    const api = {
        unlock,
        play,
        playAt,
        stopAll,
        setVolume(value) {
            if (typeof value !== 'number' || !isFinite(value)) return;
            volume = Math.max(0, Math.min(1, value));
            applyMasterGain();
        },
        getVolume: () => volume,
        setEnabled(on) {
            enabled = !!on;
            applyMasterGain();
            if (!enabled) {
                stopAll();
                if (ctx && ctx.suspend) ctx.suspend();
            } else if (ctx && ctx.resume) {
                ctx.resume();
            }
        },
        isEnabled: () => enabled,
        // Pausa do jogo: cala os sons da partida; sons de interface continuam
        setPaused(on) {
            paused = !!on;
            if (paused) {
                voices.filter((voice) => !voice.ui).forEach(stopVoice);
                voices = voices.filter((voice) => voice.ui);
            }
            if (gameBus) gameBus.gain.value = paused ? 0 : 1;
        },
        reset() {
            stopAll();
            lastPlayed = {};
            Object.keys(stats).forEach((key) => { stats[key] = 0; });
        },
        get stats() { return stats; }
    };
    return api;
})();
