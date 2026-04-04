import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReturnsContainerPage } from './returns-container-page';
import { provideRouter } from '@angular/router';

describe('ReturnsContainerPage', () => {
  let component: ReturnsContainerPage;
  let fixture: ComponentFixture<ReturnsContainerPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReturnsContainerPage],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ReturnsContainerPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
