import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CardFace } from './card-face';

function render(inputs: Record<string, string>) {
  const fixture = TestBed.createComponent(CardFace);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  return fixture;
}

describe('CardFace image support', () => {
  it('shows the card image when the design has one', () => {
    const el: HTMLElement = render({ bank: 'Axis', name: 'Flipkart', last4: '4821' }).nativeElement;
    const img = el.querySelector('img');
    expect(img?.getAttribute('src')).toBe('/cards/axis-flipkart.png');
    expect(el.textContent).toContain('4821');
  });

  it('falls back to the drawn card if the image fails to load', () => {
    const fixture = render({ bank: 'Axis', name: 'Flipkart', last4: '4821' });
    const el: HTMLElement = fixture.nativeElement;
    el.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent).toContain('AXIS BANK');
  });

  it('draws the card when the design has no image configured', () => {
    const el: HTMLElement = render({ bank: 'ICICI', name: 'Coral' }).nativeElement;
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent).toContain('ICICI Bank');
  });
});
