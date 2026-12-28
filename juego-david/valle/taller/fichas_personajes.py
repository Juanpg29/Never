"""Identidad de cada personaje: proporciones y rasgos (targets de MakeHuman), piel, pelo y ropa. Son interpretaciones artísticas."""
M = 'macrodetails/'; U = M + 'universal-male-'; E = {}
def male(joven=1., viejo=0., nino=0., musc='averagemuscle', peso='averageweight', mix=None, etnia=(.62, .30, .08)):
    r = {}
    for ed, w in (('young', joven), ('old', viejo), ('child', nino)):
        if not w: continue
        for et, k in zip(('caucasian', 'african', 'asian'), etnia): r[f'{M}{et}-male-{ed}'] = w * k
        for (mu, pe), q in ((mix or {(musc, peso): 1}).items()): r[f'{U}{ed}-{mu}muscle-{pe}weight' if 'muscle' not in mu else f'{U}{ed}-{mu}-{pe}'] = w * q
    return r
P = {
 'david': dict(alto=1.70, rec={**male(.76, 0, .24, mix={('average', 'average'): .45, ('max', 'average'): .25, ('average', 'min'): .30}),
    'head/head-oval': .35, 'nose/nose-hump-incr': .12, 'nose/nose-width1-decr': .15, 'nose/nose-point-up': .10, 'eyes/*-eye-scale-incr': .10, 'eyebrows/eyebrows-trans-down': .30, 'mouth/mouth-lowerlip-volume-decr': .15, 'mouth/mouth-scale-horiz-incr': .12, 'chin/chin-bones-incr': .55, 'chin/chin-width-incr': .12, 'forehead/forehead-scale-vert-decr': .25, 'eyebrows/eyebrows-trans-forward': .25, 'head/head-fat-decr': .25, 'cheek/*-cheek-bones-incr': .25, 'chin/chin-prominent-incr': .10, 'neck/neck-scale-horiz-incr': .1},
    piel='young_lightskinned_male_diffuse', mezcla=('young_darkskinned_male_diffuse', .13), tono=[.40, .213, .122], color_pelo=[.062, .032, .018], pecas=.55, rubor=.75, sem=7, ceja='eyebrow008', ojo='brown', pelo='rizos', sombra_barba=.12, polvo=.2, cicatriz=((.031, 1.0), (.040, 1.0)), arrugas=1.7, malla=2),
 'goliat': dict(alto=2.90, rec={**male(.72, .28, 0, mix={('max', 'average'): .7, ('max', 'max'): .3}, etnia=(.8, .1, .1)), M + 'height/male-young-maxmuscle-averageweight-maxheight': .55,
    'head/head-scale-horiz-decr': .25, 'head/head-scale-vert-decr': .35, 'head/head-scale-depth-decr': .25, 'head/head-square': .55, 'nose/nose-hump-incr': .6, 'nose/nose-width2-incr': .4, 'nose/nose-volume-incr': .3, 'eyebrows/eyebrows-trans-down': .5, 'eyebrows/eyebrows-angle-down': .4, 'forehead/forehead-trans-forward': .35, 'chin/chin-width-incr': .5, 'chin/chin-prominent-incr': .4, 'cheek/*-cheek-bones-incr': .5, 'eyes/*-eye-scale-decr': .25, 'mouth/mouth-scale-horiz-incr': .3, 'neck/neck-scale-horiz-incr': .5},
    piel='middleage_lightskinned_male_diffuse', mezcla=('old_lightskinned_male_diffuse', .35), tono=[.31, .162, .092], color_pelo=[.045, .030, .022], pecas=.25, rubor=.6, sem=21, ceja='eyebrow010', ojo='brown', pelo='largo', yelmo=[(0, 60), (60, 60), (74, 6), (180, 25)], barba='espesa', polvo=.45, sombra_barba=.6, arrugas=3.4, malla=2),
 'saul': dict(alto=1.86, rec={**male(.45, .55, 0, mix={('average', 'average'): .6, ('max', 'average'): .4}, etnia=(.7, .22, .08)), M + 'height/male-young-averagemuscle-averageweight-maxheight': .4,
    'head/head-rectangular': .5, 'nose/nose-hump-incr': .45, 'nose/nose-scale-vert-incr': .3, 'eyes/*-eye-bag-incr': .5, 'cheek/*-cheek-volume-decr': .4, 'mouth/mouth-angles-down': .3, 'eyebrows/eyebrows-angle-up': .2},
    piel='middleage_lightskinned_male_diffuse', mezcla=('old_lightskinned_male_diffuse', .45), tono=[.37, .205, .125], color_pelo=[.10, .082, .070], canas=.4, pecas=.15, rubor=.4, sem=33, ceja='eyebrow001', ojo='brown', pelo='largo', barba='larga', polvo=.05, sombra_barba=.5, arrugas=3.6, malla=1),
 'soldado_a': dict(alto=1.74, rec={**male(.8, .2, 0, mix={('average', 'average'): .5, ('max', 'average'): .5}), 'head/head-square': .3, 'nose/nose-hump-incr': .5, 'chin/chin-width-incr': .2, 'eyes/*-eye-scale-decr': .1},
    piel='young_lightskinned_male_diffuse3', mezcla=('young_darkskinned_male_diffuse', .22), tono=[.36, .195, .115], color_pelo=[.05, .033, .024], pecas=.2, rubor=.5, sem=41, ceja='eyebrow010', ojo='brown', yelmo=[(0, 60), (55, 60), (75, 20), (180, 5)], pelo='corto', barba='corta', polvo=.4, sombra_barba=.6, arrugas=2.4, malla=0),
 'soldado_b': dict(alto=1.77, rec={**male(.9, .1, 0, mix={('max', 'average'): .7, ('average', 'min'): .3}, etnia=(.55, .4, .05)), 'head/head-triangular': .4, 'nose/nose-width3-incr': .3, 'cheek/*-cheek-bones-incr': .5, 'mouth/mouth-lowerlip-volume-incr': .3},
    piel='young_lightskinned_male_diffuse2', mezcla=('young_darkskinned_male_diffuse', .32), tono=[.30, .160, .095], color_pelo=[.04, .028, .022], pecas=.2, rubor=.4, sem=52, ceja='eyebrow008', ojo='brown', yelmo=[(0, 90), (40, 60), (60, 26), (180, 26)], pelo='rizos_cortos', barba='corta', polvo=.4, sombra_barba=.7, arrugas=2.2, malla=0),
}
