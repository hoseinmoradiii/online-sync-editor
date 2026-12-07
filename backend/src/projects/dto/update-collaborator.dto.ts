import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { CollaboratorRole } from '../../common/enums/collaborator-role.enum';

export class UpdateCollaboratorDto {
  @ApiProperty({ enum: [CollaboratorRole.EDITOR, CollaboratorRole.VIEWER] })
  @IsEnum(CollaboratorRole)
  role: CollaboratorRole;
}
