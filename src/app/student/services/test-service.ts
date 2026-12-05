import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Pageable } from '../models/test';
import { Observable } from 'rxjs';
import { UserProfile } from '../models/profile';

@Injectable({
  providedIn: 'root',
})
export class TestService {
  private API_URL = environment.API_URL;

  constructor(private http: HttpClient) {}

  getMyProfile() {
    return this.http.get<{ data: UserProfile }>(`${this.API_URL}/users/me`);
  }

  testById(id: number) {
    return this.http.get(`${this.API_URL}/tests/${id}/preview`);
  }

  startAttempt(testId: number) {
    return this.http.post(`${this.API_URL}/attempts/start`, {testId: testId});
  }

  attemptById(attemptId: number) {
    return this.http.get(`${this.API_URL}/attempts/${attemptId}`);
  }

getAudioSrc(filename: string): Observable<Blob> {
  return this.http.get(`${this.API_URL}/media/${filename}`, {
    responseType: 'blob'
  });
}

  saveAnswer(attemptId: number, payload: any) {
    return this.http.put(`${this.API_URL}/attempts/${attemptId}/answer`, payload);
  }

  submitAttempt(attemptId: number) {
    return this.http.post(`${this.API_URL}/attempts/${attemptId}/submit`, {});
  }

  getResults(attemptId: number) {
    return this.http.get(`${this.API_URL}/attempts/${attemptId}/results`);
  }

  getTests(pageable: Pageable = { page: 0, size: 100 }) {
    let params = new HttpParams()
      .set('page', pageable.page.toString())
      .set('size', pageable.size.toString());

    if (pageable.search) {
      params = params.set('search', pageable.search);
    }
    if (pageable.testType) {
      params = params.set('testType', pageable.testType);
    }

    if (pageable.sort) {
      params = params.set('sort', pageable.sort);
    }

    return this.http.get(`${this.API_URL}/tests`, { params });
  }

  getMyHistory(pageable: Pageable = { page: 0, size: 10 }) {
    let params = new HttpParams()
      .set('page', pageable.page.toString())
      .set('size', pageable.size.toString());

    if (pageable.sort) {
      params = params.set('sort', pageable.sort);
    }

    return this.http.get(`${this.API_URL}/attempts/my-history`, { params });
  }




  
}
