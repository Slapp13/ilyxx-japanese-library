/** Tells the platform's momentum from the fingers in pixel wheel events. */
export declare class WheelMomentumDetector {
    private lastTime;
    private lastX;
    private lastY;
    private base;
    private peak;
    private falls;
    private rises;
    private heldSince;
    private momentum;
    reset(): void;
    isMomentum(event: WheelEvent, deltaX: number, deltaY: number): boolean;
    private restart;
}
