import { BadRequestException } from '@nestjs/common';
import { ValidationError } from 'class-validator';
import {
  buildValidationFieldErrors,
  flattenValidationErrors,
  pickPrimaryValidationIssue,
} from './validation-error.util';

export function validationExceptionFactory(errors: ValidationError[]) {
  const issues = flattenValidationErrors(errors);
  const fieldErrors = buildValidationFieldErrors(issues);
  const first = pickPrimaryValidationIssue(issues);
  return new BadRequestException({
    message: first?.message ?? 'Validation failed',
    field: first?.field,
    errors: fieldErrors,
  });
}