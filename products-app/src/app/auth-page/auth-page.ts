import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { KENDO_BUTTON } from '@progress/kendo-angular-buttons';
import { AuthService } from '../auth.service';

@Component({
  imports: [ReactiveFormsModule, RouterLink, KENDO_BUTTON],
  templateUrl: './auth-page.html',
  styleUrl: './auth-page.css',
})
export class AuthPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly untilDestroyed = takeUntilDestroyed();

  protected readonly signup = this.route.snapshot.data['signup'] === true;
  protected readonly returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
  protected readonly submitting = signal(false);
  protected readonly error = signal('');
  protected readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: Validators.required }),
    password: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  protected submit() {
    if (this.form.invalid || this.submitting()) {
      return;
    }

    this.error.set('');
    this.submitting.set(true);
    const { username, password } = this.form.getRawValue();
    const request = this.signup
      ? this.authService.signup(username, password)
      : this.authService.login(username, password);

    request.pipe(this.untilDestroyed).subscribe({
      next: () => {
        const destination =
          this.returnUrl && /^\/products(?:\/(?:add|\d+))?$/.test(this.returnUrl)
            ? this.returnUrl
            : '/products';
        void this.router.navigateByUrl(destination, { replaceUrl: true });
      },
      error: (error: HttpErrorResponse) => {
        this.submitting.set(false);
        if (this.signup && error.status === 409) {
          this.error.set('That username is already taken.');
        } else if (this.signup && error.status === 400) {
          this.error.set('Use 3–50 characters for your username and 8–72 for your password.');
        } else if (!this.signup && error.status === 401) {
          this.error.set('Wrong username or password.');
        } else {
          this.error.set(
            this.signup
              ? 'Could not create your account. Try again.'
              : 'Could not sign in. Try again.',
          );
        }
      },
    });
  }
}
