import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PointSettingsPage } from './point-settings-page';

import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { PointsSettingsApiService } from '../../../services/points-settings-api';
import { ConfirmationService } from 'primeng/api';

describe('PointSettingsPage', () => {
  let component: PointSettingsPage;
  let fixture: ComponentFixture<PointSettingsPage>;

  const pointSettingsApiMock = {
    getAll: () => of({ settings: [] }),
    toggleStatus: () => of({}),
    delete: () => of({}),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PointSettingsPage],
      providers: [
        { provide: PointsSettingsApiService, useValue: pointSettingsApiMock },
        Title,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PointSettingsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
