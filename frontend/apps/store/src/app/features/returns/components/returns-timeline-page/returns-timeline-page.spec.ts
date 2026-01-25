import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReturnsTimelinePage } from './returns-timeline-page';

describe('ReturnsTimelinePage', () => {
  let component: ReturnsTimelinePage;
  let fixture: ComponentFixture<ReturnsTimelinePage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReturnsTimelinePage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReturnsTimelinePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
