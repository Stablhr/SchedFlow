import {v2 as cloudinary} from 'cloudinary';

jest.mock('cloudinary', () => ({v2: {config: jest.fn(), api: {resource: jest.fn()}, utils: {}, uploader: {}}}));
jest.mock('../api/config/env', () => ({env: {CLOUDINARY_CLOUD_NAME: 'c', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's'}}));

import {fileStorage} from '../api/services/fileStorage';

const resource = jest.mocked(cloudinary.api.resource);

beforeEach(() => resource.mockReset());

describe('fileStorage.inspect', () => {
  it('is configured with all three keys', () => {
    expect(fileStorage.isConfigured()).toBe(true);
  });
  it('uses asset_folder when present (dynamic folders)', async () => {
    resource.mockResolvedValue({bytes: 10, format: 'PNG', asset_folder: 'schedflow/w/t'});
    expect(await fileStorage.inspect('abc', 'image')).toEqual({bytes: 10, format: 'png', folder: 'schedflow/w/t'});
    expect(resource).toHaveBeenCalledWith('abc', {resource_type: 'image', type: 'authenticated'});
  });
  it('falls back to the public_id dirname without asset_folder (fixed folders)', async () => {
    resource.mockResolvedValue({bytes: 10, format: 'pdf'});
    expect((await fileStorage.inspect('schedflow/w/t/abc', 'image'))?.folder).toBe('schedflow/w/t');
  });
  it("asset_folder '' (root) does not fall back to the dirname", async () => {
    resource.mockResolvedValue({bytes: 10, format: 'pdf', asset_folder: ''});
    expect((await fileStorage.inspect('schedflow/w/t/abc', 'image'))?.folder).toBe('');
  });
  it('raw format comes from the public_id extension, lowercased', async () => {
    resource.mockResolvedValue({bytes: 10});
    expect((await fileStorage.inspect('dir/x.DOCX', 'raw'))?.format).toBe('docx');
  });
  it("raw without an extension -> ''", async () => {
    resource.mockResolvedValue({bytes: 10});
    expect((await fileStorage.inspect('dir.v2/x', 'raw'))?.format).toBe('');
  });
  it('404-shaped error -> null', async () => {
    resource.mockRejectedValue({error: {message: 'Resource not found - abc', http_code: 404}});
    expect(await fileStorage.inspect('abc', 'image')).toBeNull();
  });
  it('other errors are rethrown', async () => {
    const err = {error: {message: 'Server error', http_code: 500}};
    resource.mockRejectedValue(err);
    await expect(fileStorage.inspect('abc', 'image')).rejects.toBe(err);
  });
});
