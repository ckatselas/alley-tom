# Alley Tom

**Play:** https://ckatselas.github.io/alley-tom/

A React tribute to the 1984 PC game *Alley Cat*: 4-colour CGA graphics and one-voice PC-speaker music, playable with keys or touch (iPhone friendly).

Tom, the cat in this game, and all the music are original. Only the gameplay ideas come from the classic.

## How to play
- **The Alley** – Climb from the bins to the fence and up the clotheslines. Jump into an open window to enter a room. Watch out for the bulldog and for junk thrown from the windows. Catch mice on the lines for points.
- **The Rooms** – Each cleared room earns a heart. Walking on the floor leaves footprints: the broom comes to sweep them up, then chases Tom out of the room.
  - *Pantry* – catch the mice that pop out of the giant cheese.
  - *Aviary* – push the birdcage off the table, then catch the bird.
  - *Library* – push the vases off the shelves while dodging the spiders.
  - *Kennel* (from level 2) – drink every bowl of milk without waking the dogs.
  - *Aquarium* – dive into the fishbowl, eat the fish, avoid the eels and come up for air.
- **Love Tower** – Once you have enough hearts, Mimi waits in the top window. Climb through the gaps in the floors to reach her. Avoid the rival cats and Cupid's hearts.

Controls: arrows/WASD to move, Space/Z to jump, Down to drop through a line or shelf, Up/Down to swim, P to pause, M to mute.

## Development
```
npm install
npm run dev
```
Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`. Set **Settings → Pages → Source** to **GitHub Actions**.
