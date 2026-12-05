import { PackageModules } from '../../main/models/package';

/** GET /users/me. Package fields are the payment-time snapshot and are null until the user has paid. */
export interface UserProfile {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  packageCode: string | null;
  noOfAllowedTest: number | null;
  packageModules: PackageModules | null;
  packageExpirationDate: string | null;
}
