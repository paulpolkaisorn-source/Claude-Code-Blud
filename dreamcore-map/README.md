# The Sleepwalker's House

A dreamcore mansion and open map for a game: 42 rooms on five levels, three towers, a main island, four satellite islands and a sky full of clouds, eyes and stars. The whole map is about 585 x 584 x 235 m.

![Front of the house](screenshots/01_front.jpg)

## Files

| File | What it is |
| --- | --- |
| `export/dreamcore_map.glb` | The map to look at: 790,528 triangles, 64 materials, 32 tiling textures packed inside |
| `export/dreamcore_collision.glb` | Simplified shapes for physics: 320,256 triangles, no materials. Each mesh name ends in `-col` |
| `export/map_data.json` | Spawn point, room centres and sizes, landmarks, and 264 light positions with colour and range |
| `src/` | The generator that makes all three |

## Importing

- 1 unit is 1 metre. Y is up and -Z is north. The front door faces +Z.
- Import both GLB files at the same position (0, 0, 0). Show the first one, and use the second as static triangle-mesh collision.
- Godot 4 turns meshes whose names end in `-col` into collision by itself.
- The map holds empty nodes for `SPAWN_player`, every `ROOM_*`, `POI_*` and `LIGHT_*`. No light sources are included, so place point lights at the `LIGHT_*` nodes or from `map_data.json`. Lighting all 264 at once is heavy: switch on only the ones near the player.
- Glass and water are transparent. Water, foliage and clouds have no collision.

## Player size

Set the character's step height to 0.35 m or more. Checked with a player 1.8 m tall and 0.3 m in radius: 63 of 63 rooms and landmarks can be reached from the spawn point without jumping. With a 0.3 m step, only the pond pier needs a jump. The player starts beside the bed on the waking isle, 236 m in front of the house.

## Parts you can hide, stream or animate

- House: `house_basement`, `house_ground`, `house_first`, `house_second`, `house_attic`, `house_exterior`, `house_roof`, `tower_west`, `tower_east`, `tower_clock`
- Island: `main_island`, `paths`, `front_garden`, `playground`, `hedge_maze`, `pond`, `field_of_doors`, `mushroom_forest`, `empty_suburb`, `trees`, `stair_to_nowhere`
- Around it: `waking_isle`, `carousel_isle`, `drowned_temple`, `cloud_station`, `bridges`, `drifting_isles`
- Sky: `rainbow`, `sleeping_moon`, `sky_eyes`, `clouds`, `hanging_stars`, `balloon_ships`
- Ready to move, with their own pivots: `carousel_spinner`, `dream_train`, `clock_hour_hand_1` to `4`, `clock_minute_hand_1` to `4`

## Rebuilding

Needs Node 22 and no packages.

```bash
node src/build.mjs
```

This rewrites `export/`, then checks that every solid is closed and that every room can be reached. Rooms are in `src/house.mjs`, the outdoors in `src/grounds.mjs`, props in `src/props.mjs`, and colours and textures in `src/materials.mjs`. Add `--stl DIR` to also write one STL per material, in millimetres.
