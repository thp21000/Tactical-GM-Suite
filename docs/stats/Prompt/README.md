# Prompts mono-icône — index et méthode

Documentation 0.4.24 (6 décembre 2026). Les 48 sujets initiaux et les 15 ajouts sont regroupés ici : 63 prompts autonomes, 62 PNG effectivement livrés, le rubis restant un sujet de production non intégré. Les 63 fichiers audio couvrent les 62 icônes livrées (deux variantes cœur brisé).

## Méthode de production

Une génération par sujet, jamais une planche ou une série de variantes. Les premiers essais en lots avaient mélangé les sujets. Ouvrir idéalement un nouveau chat, joindre un seul prompt, demander de suivre uniquement celui-ci et produire une seule image. Vérifier fond réellement transparent, silhouette et lisibilité à petite taille ; enregistrer sous l'ID technique .png dans la catégorie appropriée de src/features/stats/assets/icons/. Les prompts doivent rester autonomes et ne pas contenir de notes de version ni dépendre d'une image modèle indisponible.

Le registre statTrackerIcons.ts ne charge que les PNG effectivement présents ; les accents et labels y sont déclarés indépendamment. Aucun sens de tracker n'est déduit de l'icône. Voir [Stats](../README.md) et [audio](../STAT_AUDIO_FEEDBACK_V1.md).

## Index complet

| Famille | Nom | ID | Prompt | PNG livré |
|---|---|---|---|---|
| body | Cœur | `body_heart` | [Ouvrir](body/body_heart.md) | Oui |
| body | Cœur brisé | `body_broken_heart` | [Ouvrir](body/body_broken_heart.md) | Oui |
| body | Goutte | `body_drop` | [Ouvrir](body/body_drop.md) | Oui |
| body | Crâne | `body_skull` | [Ouvrir](body/body_skull.md) | Oui |
| body | Os | `body_bone` | [Ouvrir](body/body_bone.md) | Oui |
| body | Soin | `body_heal_cross` | [Ouvrir](body/body_heal_cross.md) | Oui |
| body | Bouclier | `body_shield` | [Ouvrir](body/body_shield.md) | Oui |
| body | Bouclier fissuré | `body_cracked_shield` | [Ouvrir](body/body_cracked_shield.md) | Oui |
| body | Casque | `body_helmet` | [Ouvrir](body/body_helmet.md) | Oui |
| body | Armure | `body_armor` | [Ouvrir](body/body_armor.md) | Oui |
| body | Cadenas | `body_lock` | [Ouvrir](body/body_lock.md) | Oui |
| body | Rempart | `body_wall` | [Ouvrir](body/body_wall.md) | Oui |
| arcane | Rune | `arcane_rune` | [Ouvrir](arcane/arcane_rune.md) | Oui |
| arcane | Cristal | `arcane_crystal` | [Ouvrir](arcane/arcane_crystal.md) | Oui |
| arcane | Étoile | `arcane_star` | [Ouvrir](arcane/arcane_star.md) | Oui |
| arcane | Œil | `arcane_eye` | [Ouvrir](arcane/arcane_eye.md) | Oui |
| arcane | Portail | `arcane_portal` | [Ouvrir](arcane/arcane_portal.md) | Oui |
| arcane | Flamme | `arcane_flame` | [Ouvrir](arcane/arcane_flame.md) | Oui |
| arcane | Épée | `arcane_sword` | [Ouvrir](arcane/arcane_sword.md) | Oui |
| arcane | Arc | `arcane_bow` | [Ouvrir](arcane/arcane_bow.md) | Oui |
| arcane | Projectile | `arcane_projectile` | [Ouvrir](arcane/arcane_projectile.md) | Oui |
| arcane | Cible | `arcane_target` | [Ouvrir](arcane/arcane_target.md) | Oui |
| arcane | Explosion | `arcane_explosion` | [Ouvrir](arcane/arcane_explosion.md) | Oui |
| arcane | Éclair | `arcane_lightning` | [Ouvrir](arcane/arcane_lightning.md) | Oui |
| arcane | Hache | `arcane_axe` | [Ouvrir](arcane/arcane_axe.md) | Oui |
| arcane | Gelée | `arcane_slime` | [Ouvrir](arcane/arcane_slime.md) | Oui |
| arcane | Boule de feu | `arcane_fireball` | [Ouvrir](arcane/arcane_fireball.md) | Oui |
| arcane | Livre | `arcane_book` | [Ouvrir](arcane/arcane_book.md) | Oui |
| resource | Fiole | `resource_vial` | [Ouvrir](resource/resource_vial.md) | Oui |
| resource | Sacoche | `resource_pouch` | [Ouvrir](resource/resource_pouch.md) | Oui |
| resource | Torche | `resource_torch` | [Ouvrir](resource/resource_torch.md) | Oui |
| resource | Ration | `resource_ration` | [Ouvrir](resource/resource_ration.md) | Oui |
| resource | Pomme | `resource_apple` | [Ouvrir](resource/resource_apple.md) | Oui |
| resource | Outil | `resource_tool` | [Ouvrir](resource/resource_tool.md) | Oui |
| resource | Pièce | `resource_coin` | [Ouvrir](resource/resource_coin.md) | Oui |
| resource | Platine | `resource_platinum` | [Ouvrir](resource/resource_platinum.md) | Oui |
| resource | Or | `resource_gold` | [Ouvrir](resource/resource_gold.md) | Oui |
| resource | Argent | `resource_silver` | [Ouvrir](resource/resource_silver.md) | Oui |
| resource | Cuivre | `resource_copper` | [Ouvrir](resource/resource_copper.md) | Oui |
| resource | Gemme | `resource_gem` | [Ouvrir](resource/resource_gem.md) | Oui |
| resource | Lingot d’or | `resource_gold_ingot` | [Ouvrir](resource/resource_gold_ingot.md) | Oui |
| resource | Lingot de fer | `resource_iron_ingot` | [Ouvrir](resource/resource_iron_ingot.md) | Oui |
| resource | Lingot de cuivre | `resource_copper_ingot` | [Ouvrir](resource/resource_copper_ingot.md) | Oui |
| resource | Rubis | `resource_ruby` | [Ouvrir](resource/resource_ruby.md) | Non |
| resource | Boîte à outils | `resource_toolbox` | [Ouvrir](resource/resource_toolbox.md) | Oui |
| resource | Bourse | `resource_money_bag` | [Ouvrir](resource/resource_money_bag.md) | Oui |
| resource | Coffre | `resource_chest` | [Ouvrir](resource/resource_chest.md) | Oui |
| resource | Feuille | `resource_leaf` | [Ouvrir](resource/resource_leaf.md) | Oui |
| object | Engrenage | `object_gear` | [Ouvrir](object/object_gear.md) | Oui |
| object | Clé | `object_key` | [Ouvrir](object/object_key.md) | Oui |
| object | Bombe | `object_bomb` | [Ouvrir](object/object_bomb.md) | Oui |
| object | Sablier | `object_hourglass` | [Ouvrir](object/object_hourglass.md) | Oui |
| object | Drapeau | `object_flag` | [Ouvrir](object/object_flag.md) | Oui |
| object | Sceau | `object_seal` | [Ouvrir](object/object_seal.md) | Oui |
| object | Cercle | `object_circle` | [Ouvrir](object/object_circle.md) | Oui |
| object | Losange | `object_diamond` | [Ouvrir](object/object_diamond.md) | Oui |
| object | Carré | `object_square` | [Ouvrir](object/object_square.md) | Oui |
| object | Point | `object_dot` | [Ouvrir](object/object_dot.md) | Oui |
| object | Flèche haut | `object_arrow_up` | [Ouvrir](object/object_arrow_up.md) | Oui |
| object | Flèche bas | `object_arrow_down` | [Ouvrir](object/object_arrow_down.md) | Oui |
| object | Corbeau | `object_raven` | [Ouvrir](object/object_raven.md) | Oui |
| object | Masque | `object_mask` | [Ouvrir](object/object_mask.md) | Oui |
| object | Pierres | `object_stones` | [Ouvrir](object/object_stones.md) | Oui |

Les fichiers individuels sont des ressources de génération et restent inchangés.
