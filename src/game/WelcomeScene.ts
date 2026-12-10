import Phaser from 'phaser';

/** Paisagem provisória da fundação; o atlas definitivo pertence à fase de assets. */
class WelcomeScene extends Phaser.Scene {
  create() {
    const g = this.add.graphics();
    const rect = (
      x: number,
      y: number,
      w: number,
      h: number,
      color: number,
    ) => {
      g.fillStyle(color).fillRect(x, y, w, h);
    };
    rect(0, 0, 640, 240, 0xb7dcd0);
    rect(0, 94, 640, 146, 0x91b678);
    for (let i = 0; i < 28; i++) {
      const x = i * 25;
      const y = 76 + ((i * 17) % 26);
      rect(x, y, 32, 38, 0x7fa677);
      rect(x + 4, y - 9, 24, 30, 0x8eb17d);
    }
    rect(0, 130, 640, 110, 0xa9be75);
    for (let i = 0; i < 250; i++) {
      const x = (i * 137) % 640;
      const y = 131 + ((i * 37) % 109);
      rect(x, y, 2, 2, i % 4 === 0 ? 0xd6d493 : 0x92ac65);
    }
    rect(0, 199, 640, 24, 0xd7c399);
    rect(0, 201, 640, 2, 0xe3d2ab);
    rect(308, 138, 27, 62, 0xd7c399);
    // Casa com telhado escalonado, sombras coloridas e floreiras.
    rect(80, 130, 122, 65, 0x8e9f60);
    rect(84, 108, 110, 71, 0xe8d7ae);
    rect(84, 108, 110, 8, 0xb8916c);
    rect(183, 108, 11, 71, 0xceba92);
    for (let row = 0; row < 10; row++) {
      rect(
        74 + row * 5,
        105 - row * 4,
        130 - row * 10,
        5,
        row % 2 ? 0xb97250 : 0xc88355,
      );
    }
    rect(170, 65, 12, 24, 0x96694f);
    rect(168, 62, 16, 5, 0xc4a482);
    rect(127, 139, 24, 40, 0x8b694c);
    rect(130, 143, 18, 35, 0xa37d52);
    rect(144, 158, 2, 3, 0xf1dc99);
    for (const x of [94, 161]) {
      rect(x, 127, 20, 22, 0x987b58);
      rect(x + 3, 130, 14, 16, 0x9ec8bb);
      rect(x + 9, 130, 2, 16, 0xe7d5a5);
      rect(x + 3, 137, 14, 2, 0xe7d5a5);
      rect(x - 1, 150, 22, 5, 0xb77a50);
      for (let f = 0; f < 4; f++) rect(x + f * 5, 147, 3, 3, 0xdca888);
    }
    // Six lots de démonstration.
    for (let row = 0; row < 2; row++)
      for (let col = 0; col < 3; col++) {
        const x = 365 + col * 43;
        const y = 133 + row * 29;
        rect(x, y, 37, 24, 0x94704a);
        rect(x + 2, y + 2, 33, 20, 0xad8558);
        for (let plant = 0; plant < 3; plant++) {
          rect(x + 7 + plant * 10, y + 8, 2, 10, 0x4c7843);
          rect(x + 4 + plant * 10, y + 6, 4, 4, 0x6b954d);
          rect(x + 8 + plant * 10, y + 4, 4, 5, 0x7da253);
          if (row === 1) rect(x + 6 + plant * 10, y + 3, 4, 5, 0xe8c976);
        }
      }
    for (const x of [28, 224, 545, 594]) {
      const y = x % 2 ? 138 : 154;
      rect(x + 12, y - 8, 8, 35, 0x96764c);
      rect(x - 3, y - 39, 39, 29, 0x567c48);
      rect(x + 2, y - 49, 30, 34, 0x6a914f);
      rect(x + 8, y - 53, 17, 24, 0x7fa359);
      rect(x + 2, y - 29, 7, 4, 0x83a45b);
    }
    for (let x = 348; x < 511; x += 20) {
      rect(x, 109, 4, 17, 0xa38c61);
      rect(x, 109, 3, 15, 0xe2ce9e);
      rect(x, 115, 20, 3, 0xd6bf8e);
    }
    // Mascote autoral desenhado em pixels, sem fonte ou imagem externa.
    const farmer = this.add.graphics({ x: 291, y: 170 });
    farmer.fillStyle(0x7c9457).fillRect(-7, 14, 18, 4);
    farmer.fillStyle(0x574b3d).fillRect(-3, 9, 4, 7).fillRect(5, 9, 4, 7);
    farmer.fillStyle(0x447b78).fillRect(-4, -1, 14, 13);
    farmer
      .fillStyle(0xe2b889)
      .fillRect(-2, -12, 10, 11)
      .fillRect(-7, 0, 3, 8)
      .fillRect(10, 0, 3, 8);
    farmer.fillStyle(0x806443).fillRect(-3, -13, 12, 4);
    farmer
      .fillStyle(0xe9cc7e)
      .fillRect(-7, -13, 20, 3)
      .fillRect(-2, -19, 11, 6);
    farmer.fillStyle(0x4c513e).fillRect(1, -7, 1, 2).fillRect(6, -7, 1, 2);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced)
      this.tweens.add({
        targets: farmer,
        y: 169,
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
      });
    for (let i = 0; i < 4; i++) {
      const cloud = this.add.graphics({
        x: 70 + i * 161,
        y: 23 + (i % 2) * 18,
      });
      cloud
        .fillStyle(0xf2f1da)
        .fillRect(0, 8, 53, 9)
        .fillRect(9, 2, 33, 12)
        .fillRect(18, -2, 14, 6);
      if (!reduced)
        this.tweens.add({
          targets: cloud,
          x: cloud.x + 16,
          duration: 9000 + i * 1000,
          yoyo: true,
          repeat: -1,
        });
    }
  }
}

export function createWelcome(parent: string) {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: 640,
    height: 240,
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    audio: { noAudio: true },
    scale: { mode: Phaser.Scale.ENVELOP, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: WelcomeScene,
  });
}
