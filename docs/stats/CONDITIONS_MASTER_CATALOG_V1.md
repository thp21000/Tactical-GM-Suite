# Catalogue canonique des Conditions

Documentation de référence — version 0.4.72, 6 décembre 2026.

Les 46 identités canoniques sont communes aux assets et au runtime ; les descriptions, résumés de règles et modèles de valeur effectifs résident dans `src/features/stats/services/statConditionCatalog.ts` et les dictionnaires FR/EN. Le code est l'autorité d'exécution. Ne pas déduire une règle d'une image ni réintroduire d'alias sans migration. Les fiches de génération et descriptions redondantes ont été retirées ; la référence des règles reste accessible ci-dessous.

## 1. Périmètre et sources

### D&D 5e

La référence de cette V1 est **D&D 5e 2014 / SRD 5.1 / Basic Rules 2014**, soit les 15 conditions de l'Appendix A :

`Blinded`, `Charmed`, `Deafened`, `Exhaustion`, `Frightened`, `Grappled`, `Incapacitated`, `Invisible`, `Paralyzed`, `Petrified`, `Poisoned`, `Prone`, `Restrained`, `Stunned`, `Unconscious`.

Source de contrôle :

- D&D Beyond — Basic Rules 2014 — Appendix A: Conditions  
  `https://www.dndbeyond.com/sources/dnd/basic-rules-2014/appendix-a-conditions`
- SRD 5.1  
  `https://media.dndbeyond.com/compendium-images/srd/5.1/SRD-OGL_V5.1.pdf`

La révision D&D 2024 n'est **pas** incluse dans ce catalogue V1. Si elle est ajoutée plus tard, elle devra être traitée comme une variante de règles séparée afin de ne pas écraser le comportement 2014.

### Pathfinder 2e

La référence est **Pathfinder 2e Remaster — Player Core**, dont Archives of Nethys indexe 42 conditions.

Source de contrôle :

- Archives of Nethys — Player Core / Conditions  
  `https://2e.aonprd.com/Conditions.aspx`
- Pathfinder-FR est utilisé comme aide pour la terminologie française lorsque disponible.  
  Les traductions françaises de ce fichier sont des **labels de travail pour Tactical GM Suite** et doivent rester localisables.

### Fusion des doublons

Les conditions clairement équivalentes entre les deux systèmes ne possèdent qu'une seule entrée canonique.

Il existe :

```text
15 conditions D&D 5e
42 conditions PF2e
11 concepts communs fusionnés
= 46 entrées canoniques
```

Les 11 entrées communes sont :

`Blinded`, `Deafened`, `Frightened`, `Grappled/Grabbed`, `Invisible`, `Paralyzed`, `Petrified`, `Prone`, `Restrained`, `Stunned`, `Unconscious`.

**Important :** fusionner une entrée visuelle ne signifie jamais fusionner ses règles.  
Chaque système conserve son propre résumé mécanique.

---

## 2. Ce qui n'est volontairement pas une condition canonique

L'ancien catalogue (avant migration) contenait des entrées utiles en jeu qui ne font pas partie des listes officielles des deux systèmes ciblés. Ces exemples ne sont pas proposés comme conditions canoniques dans le runtime actuel.

Exemples :

- `Mort` / `Dead` ;
- `Marque du chasseur` / `Hunter's Mark` ;
- conditions maison ;
- maladies nommées ;
- poisons nommés ;
- malédictions nommées ;
- effets propres à un sort.

Ces éléments sont hors du catalogue canonique :

```text
condition supplémentaire
effet
marque
affliction
condition custom
```

Ils ne doivent pas être intégrés à la base canonique sans décision explicite.

---

## Index des 46 conditions

| # | ID canonique | Nom FR | Name EN | Système(s) | Valeur |
|---:|---|---|---|---|---|
| 1 | `blinded` | Aveuglé | Blinded | D&D5e + PF2e | `none` |
| 2 | `deafened` | Assourdi | Deafened | D&D5e + PF2e | `none` |
| 3 | `frightened` | Effrayé | Frightened | D&D5e + PF2e | `system-dependent` |
| 4 | `grappled` | Agrippé / Empoigné | Grappled / Grabbed | D&D5e + PF2e | `none` |
| 5 | `invisible` | Invisible | Invisible | D&D5e + PF2e | `none` |
| 6 | `paralyzed` | Paralysé | Paralyzed | D&D5e + PF2e | `none` |
| 7 | `petrified` | Pétrifié | Petrified | D&D5e + PF2e | `none` |
| 8 | `prone` | À terre | Prone | D&D5e + PF2e | `none` |
| 9 | `restrained` | Entravé | Restrained | D&D5e + PF2e | `none` |
| 10 | `stunned` | Étourdi | Stunned | D&D5e + PF2e | `system-dependent` |
| 11 | `unconscious` | Inconscient | Unconscious | D&D5e + PF2e | `none` |
| 12 | `charmed` | Charmé | Charmed | D&D5e | `none` |
| 13 | `exhaustion` | Épuisement | Exhaustion | D&D5e | `value-1-6` |
| 14 | `incapacitated` | Neutralisé | Incapacitated | D&D5e | `none` |
| 15 | `poisoned` | Empoisonné | Poisoned | D&D5e | `none` |
| 16 | `broken` | Brisé | Broken | PF2e | `none` |
| 17 | `clumsy` | Maladroit | Clumsy | PF2e | `value` |
| 18 | `concealed` | Masqué | Concealed | PF2e | `none` |
| 19 | `confused` | Confus | Confused | PF2e | `none` |
| 20 | `controlled` | Contrôlé | Controlled | PF2e | `none` |
| 21 | `dazzled` | Ébloui | Dazzled | PF2e | `none` |
| 22 | `doomed` | Condamné | Doomed | PF2e | `value` |
| 23 | `drained` | Drainé | Drained | PF2e | `value` |
| 24 | `dying` | Mourant | Dying | PF2e | `value` |
| 25 | `encumbered` | Encombré | Encumbered | PF2e | `none` |
| 26 | `enfeebled` | Affaibli | Enfeebled | PF2e | `value` |
| 27 | `fascinated` | Fasciné | Fascinated | PF2e | `none` |
| 28 | `fatigued` | Fatigué | Fatigued | PF2e | `none` |
| 29 | `fleeing` | En fuite | Fleeing | PF2e | `none` |
| 30 | `friendly` | Amical | Friendly | PF2e | `none` |
| 31 | `helpful` | Serviable | Helpful | PF2e | `none` |
| 32 | `hidden` | Caché | Hidden | PF2e | `none` |
| 33 | `hostile` | Hostile | Hostile | PF2e | `none` |
| 34 | `immobilized` | Immobilisé | Immobilized | PF2e | `none` |
| 35 | `indifferent` | Indifférent | Indifferent | PF2e | `none` |
| 36 | `observed` | Observé | Observed | PF2e | `none` |
| 37 | `off_guard` | Garde-basse | Off-Guard | PF2e | `none` |
| 38 | `persistent_damage` | Dégâts persistants | Persistent Damage | PF2e | `typed-value` |
| 39 | `quickened` | Accéléré | Quickened | PF2e | `none` |
| 40 | `sickened` | Malade | Sickened | PF2e | `value` |
| 41 | `slowed` | Ralenti | Slowed | PF2e | `value` |
| 42 | `stupefied` | Stupéfié | Stupefied | PF2e | `value` |
| 43 | `undetected` | Non détecté | Undetected | PF2e | `none` |
| 44 | `unfriendly` | Inamical | Unfriendly | PF2e | `none` |
| 45 | `unnoticed` | Inaperçu | Unnoticed | PF2e | `none` |
| 46 | `wounded` | Blessé | Wounded | PF2e | `value` |

---

## Maintenance

Les PNG canoniques sont sous `src/features/stats/assets/condition/Icon/`. Les miniatures de 256 px sont générées au build ; les mêmes assets servent en FR et EN. Les valeurs, niveaux et durées sont des données de l'interface, pas des images distinctes. Les conditions inconnues sont écartées par la normalisation actuelle. D&D 2024, conditions maison et automatisations circonstancielles restent hors périmètre. Voir [runtime](CONDITIONS_RUNTIME_SYNC.md), [dérivations](CONDITION_DERIVATIONS.md) et [localisation](../LOCALIZATION_AND_SYSTEMS.md).
