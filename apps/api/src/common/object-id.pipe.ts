import {
  Injectable,
  NotFoundException,
  type PipeTransform,
} from '@nestjs/common';
import { Types } from 'mongoose';

/** Turns an `:id` route parameter into an ObjectId; anything else is a 404. */
@Injectable()
export class ObjectIdPipe implements PipeTransform<string, Types.ObjectId> {
  transform(value: string): Types.ObjectId {
    if (
      !Types.ObjectId.isValid(value) ||
      String(new Types.ObjectId(value)) !== value.toLowerCase()
    ) {
      throw new NotFoundException();
    }
    return new Types.ObjectId(value);
  }
}
