import { clampZoom, PhotoGesture, ZOOM_MAX, ZOOM_TAP, zoomAt } from "@obmen/shared";
import { describe, expect, it } from "vitest";

// Телефон саҳнаси 400×800, расм квадрат: оддий ўлчамда 400×400 бўлиб кўринади.
const BOX = { w: 400, h: 800, iw: 1000, ih: 1000 };
const make = (box = BOX) => new PhotoGesture(() => box);
const tap = (g: PhotoGesture, x: number, y: number, t: number) => {
  g.down(1, x, y, t);
  return g.up(1, x, y, t + 60);
};
const doubleTap = (g: PhotoGesture, x: number, y: number, t = 0) => {
  tap(g, x, y, t);
  tap(g, x, y, t + 150);
};
const drag = (g: PhotoGesture, dx: number, dy: number, t = 1000) => {
  g.down(1, 0, 0, t);
  for (let i = 1; i <= 10; i++) g.move(1, (dx * i) / 10, (dy * i) / 10);
  return g.up(1, dx, dy, t + 300);
};

describe("расмни катталаштириб суриш", () => {
  it("икки марта босилса катталашади, яна босилса асл ҳолига қайтади", () => {
    const g = make();
    tap(g, 0, 0, 0);
    expect(g.view.s).toBe(1);
    tap(g, 0, 0, 150);
    expect(g.view.s).toBe(ZOOM_TAP);
    doubleTap(g, 0, 0, 1000);
    expect(g.view).toEqual({ s: 1, x: 0, y: 0 });
  });

  it("катталашган расм бармоқ кетидан, айнан ўша томонга юради (тескари эмас)", () => {
    for (const [dx, dy] of [[60, 0], [-60, 0], [0, 50], [0, -50], [40, -30]]) {
      const g = make();
      doubleTap(g, 0, 0);
      expect(drag(g, dx, dy)).toBeNull();
      expect(g.view.x).toBeCloseTo(dx);
      expect(g.view.y).toBeCloseTo(dy);
      expect(g.view.s).toBe(ZOOM_TAP);
    }
  });

  it("расм четида тўхтайди", () => {
    const g = make();
    doubleTap(g, 0, 0);
    drag(g, 5000, -5000);
    expect(g.view.x).toBe((400 * ZOOM_TAP - 400) / 2);
    expect(g.view.y).toBe(-(400 * ZOOM_TAP - 800) / 2);
    // Саҳнадан кичик томон марказда туради.
    expect(clampZoom({ s: 1.5, x: 0, y: 90 }, BOX).y).toBe(0);
  });

  it("босилган нуқта ўз жойида қолади", () => {
    const v = zoomAt({ s: 1, x: 0, y: 0 }, 2, 100, 50);
    expect((100 - v.x) / v.s).toBeCloseTo(100);
    expect((50 - v.y) / v.s).toBeCloseTo(50);
  });

  it("икки бармоқ: ёйилса катталашади, қисилса асл ҳолига қайтади, варақламайди", () => {
    const g = make();
    g.down(1, -50, 0, 0);
    g.down(2, 50, 0, 10);
    g.move(1, -100, 0);
    g.move(2, 100, 0);
    expect(g.view.s).toBeCloseTo(2);
    expect(g.view.x).toBeCloseTo(0);
    // Бир бармоқ кўтарилгач, қолгани суришда давом этади.
    expect(g.up(2, 100, 0, 400)).toBeNull();
    g.move(1, -70, 0);
    expect(g.view.x).toBeCloseTo(30);
    expect(g.up(1, -70, 0, 600)).toBeNull();
    expect(g.zoomed).toBe(true);

    g.down(1, -100, 0, 1000);
    g.down(2, 100, 0, 1010);
    g.move(1, -20, 0);
    g.move(2, 20, 0);
    g.up(1, -20, 0, 1300);
    expect(g.up(2, 200, 0, 1400)).toBeNull();
    expect(g.view).toEqual({ s: 1, x: 0, y: 0 });
  });

  it("икки бармоқ билан чекдан ошмайди", () => {
    const g = make();
    g.down(1, -5, 0, 0);
    g.down(2, 5, 0, 0);
    g.move(2, 390, 0);
    expect(g.view.s).toBe(ZOOM_MAX);
  });

  it("варақлаш фақат оддий ўлчамда", () => {
    const g = make();
    expect(drag(g, -90, 10)).toBe("next");
    expect(drag(g, 90, 10)).toBe("prev");
    expect(drag(g, -30, 0)).toBeNull();
    expect(drag(g, -60, 200)).toBeNull();
    expect(g.view).toEqual({ s: 1, x: 0, y: 0 });
    doubleTap(g, 0, 0, 5000);
    expect(drag(g, -150, 0, 6000)).toBeNull();
  });

  it("сичқонча: бир босишда катталашади, ғилдирак ҳам ишлайди", () => {
    const g = make();
    g.down(1, 30, 0, 0);
    g.up(1, 30, 0, 80, true);
    expect(g.view.s).toBe(ZOOM_TAP);
    expect(g.view.x).toBeCloseTo(30 - 30 * ZOOM_TAP);
    g.wheel(5000, 0, 0);
    expect(g.view).toEqual({ s: 1, x: 0, y: 0 });
  });
});
