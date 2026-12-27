class HapticsService {
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private buzz(pattern: number | number[]): void {
    if (!this.enabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Unsupported device
    }
  }

  tick(): void {
    this.buzz(12);
  }

  firefly(): void {
    this.buzz([14, 24, 18]);
  }

  unlock(): void {
    this.buzz([16, 28, 22]);
  }

  burn(): void {
    this.buzz([25, 30, 35]);
  }

  win(): void {
    this.buzz([18, 40, 24]);
  }
}

export const hapticsService = new HapticsService();

