import { geolocationErrorMessage } from "./geolocationMessage";

describe("geolocationErrorMessage", () => {
  it("translates the standard GeolocationPositionError codes to Bangla", () => {
    expect(geolocationErrorMessage({ code: 1 })).toMatch(/অনুমতি/);
    expect(geolocationErrorMessage({ code: 2 })).toMatch(/পাওয়া যাচ্ছে না/);
    expect(geolocationErrorMessage({ code: 3 })).toMatch(/সময়/);
  });

  it("never echoes the browser's English message", () => {
    const message = geolocationErrorMessage({ code: 1, message: "User denied Geolocation" } as { code: number });
    expect(message).not.toMatch(/User denied/);
    expect(geolocationErrorMessage(null)).toBe("অবস্থান নির্ণয় করা যায়নি।");
  });
});
