const COLOR_MARCADOR = 0xffd34d;
const RADIO_MARCADOR = 70;

export class MarcadorTutorial {
    #escena;
    #anillo;
    #letra;
    #tiempo;
    #clave;

    constructor(escena) {
        this.#escena = escena;
        this.#anillo = escena.add.graphics().setDepth(6);
        this.#letra = escena.add.text(0, 0, '', {
            fontFamily: 'Arial, sans-serif',
            fontSize: '64px',
            fontStyle: 'bold',
            color: '#ffd34d',
            stroke: '#0b1220',
            strokeThickness: 8
        }).setOrigin(0.5).setDepth(16);
        this.#tiempo = 0;
        this.#clave = '';
        this.ocultar();
    }

    mostrar(objetivo, dt = 0) {
        if (!objetivo) {
            this.ocultar();
            return;
        }

        this.#tiempo += Number.isFinite(dt) ? dt : 0;
        const pulso = 1 + Math.sin(this.#tiempo * 5) * 0.08;
        const clave = `${objetivo.letra}:${objetivo.x}:${objetivo.y}`;
        if (clave !== this.#clave) {
            this.#clave = clave;
            this.#letra.setText(objetivo.letra ?? '');
            this.#letra.setPosition(objetivo.x, objetivo.y);
        }

        this.#anillo.clear();
        this.#anillo.fillStyle(COLOR_MARCADOR, 0.16);
        this.#anillo.fillCircle(objetivo.x, objetivo.y, RADIO_MARCADOR * pulso);
        this.#anillo.lineStyle(5, COLOR_MARCADOR, 0.95);
        this.#anillo.strokeCircle(objetivo.x, objetivo.y, RADIO_MARCADOR * pulso);
        this.#anillo.setVisible(true);
        this.#letra.setScale(pulso);
        this.#letra.setVisible(true);
    }

    ocultar() {
        this.#anillo.clear();
        this.#anillo.setVisible(false);
        this.#letra.setVisible(false);
        this.#clave = '';
    }

    destruir() {
        this.#anillo.destroy();
        this.#letra.destroy();
    }
}
