import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReleasingQueuePage } from './releasing-queue-page';

describe('ReleasingQueuePage', () => {
  let component: ReleasingQueuePage;
  let fixture: ComponentFixture<ReleasingQueuePage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReleasingQueuePage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReleasingQueuePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
