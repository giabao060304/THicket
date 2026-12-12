import { applyDecorators } from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export const ImageUpload = () => applyDecorators(IsOptional(), IsString(), MaxLength(320_040));
