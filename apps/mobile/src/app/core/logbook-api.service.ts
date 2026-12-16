import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  AscentDto,
  ClimbDto,
  CreateAscentInput,
  CreateLocationInput,
  CreateSessionInput,
  DateRange,
  HeatmapDto,
  KilterImportInput,
  KilterImportResult,
  LocationDto,
  SessionDto,
  SessionListItemDto,
  SetPinInput,
  UpdateAscentInput,
  UpdateLocationInput,
  UpdateSessionInput,
} from '@climbinghub/shared';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';

/** The logbook endpoints of the API (see apps/api/README.md). */
@Injectable({ providedIn: 'root' })
export class LogbookApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  /** Places by name; with `within`, only the places inside that one. */
  findLocations(query = '', within?: string): Promise<LocationDto[]> {
    const params = within ? search(query).set('within', within) : search(query);
    return firstValueFrom(this.http.get<LocationDto[]>(`${this.base}/locations`, { params }));
  }

  /** Who may see where a place is; everything inside it follows. */
  updateLocation(id: string, input: UpdateLocationInput): Promise<LocationDto> {
    return firstValueFrom(this.http.patch<LocationDto>(`${this.base}/locations/${id}`, input));
  }

  createLocation(input: CreateLocationInput): Promise<LocationDto> {
    return firstValueFrom(this.http.post<LocationDto>(`${this.base}/locations`, input));
  }

  /** One location, with its pin when the viewer may see it. */
  getLocation(id: string): Promise<LocationDto> {
    return firstValueFrom(this.http.get<LocationDto>(`${this.base}/locations/${id}`));
  }

  /** Every pinned location the viewer may see, for the map. */
  pinnedLocations(): Promise<LocationDto[]> {
    return firstValueFrom(this.http.get<LocationDto[]>(`${this.base}/locations/pinned`));
  }

  setPin(id: string, input: SetPinInput): Promise<LocationDto> {
    return firstValueFrom(this.http.put<LocationDto>(`${this.base}/locations/${id}/pin`, input));
  }

  removePin(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/locations/${id}/pin`));
  }

  findClimbs(locationId: string, query = ''): Promise<ClimbDto[]> {
    return firstValueFrom(
      this.http.get<ClimbDto[]>(`${this.base}/locations/${locationId}/climbs`, { params: search(query) }),
    );
  }

  /** Climbing days in a range of local dates (at most 371 days). */
  heatmap(range: DateRange): Promise<HeatmapDto> {
    return firstValueFrom(this.http.get<HeatmapDto>(`${this.base}/heatmap`, { params: { ...range } }));
  }

  /** Imports a Kilter Board logbook the app has parsed. */
  importKilter(input: KilterImportInput): Promise<KilterImportResult> {
    return firstValueFrom(this.http.post<KilterImportResult>(`${this.base}/imports/kilter`, input));
  }

  listSessions(): Promise<SessionListItemDto[]> {
    return firstValueFrom(this.http.get<SessionListItemDto[]>(`${this.base}/sessions`));
  }

  /** Every session on one local date, with its climbs. */
  sessionsOn(date: string): Promise<SessionDto[]> {
    return firstValueFrom(this.http.get<SessionDto[]>(`${this.base}/days/${date}`));
  }

  getSession(id: string): Promise<SessionDto> {
    return firstValueFrom(this.http.get<SessionDto>(`${this.base}/sessions/${id}`));
  }

  createSession(input: CreateSessionInput): Promise<SessionDto> {
    return firstValueFrom(this.http.post<SessionDto>(`${this.base}/sessions`, input));
  }

  updateSession(id: string, input: UpdateSessionInput): Promise<SessionDto> {
    return firstValueFrom(this.http.patch<SessionDto>(`${this.base}/sessions/${id}`, input));
  }

  deleteSession(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/sessions/${id}`));
  }

  /** `input` is sent as the API expects it; `attempts` defaults to 1 there. */
  addAscent(sessionId: string, input: AscentRequest): Promise<AscentDto> {
    return firstValueFrom(this.http.post<AscentDto>(`${this.base}/sessions/${sessionId}/ascents`, input));
  }

  updateAscent(id: string, input: UpdateAscentInput): Promise<AscentDto> {
    return firstValueFrom(this.http.patch<AscentDto>(`${this.base}/ascents/${id}`, input));
  }

  deleteAscent(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.base}/ascents/${id}`));
  }
}

/** What the app sends to log a climb (before the API's defaults). */
export type AscentRequest = Omit<CreateAscentInput, 'attempts'> & { attempts?: number };

function search(query: string): HttpParams {
  return query.trim() ? new HttpParams().set('q', query.trim()) : new HttpParams();
}
