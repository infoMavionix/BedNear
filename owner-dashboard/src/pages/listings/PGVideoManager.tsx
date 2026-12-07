
import { useEffect, useState } from "react";
import axios from "axios";
import { Video, Upload, Trash2, Loader2 } from "lucide-react";
import {
  listingVideoService,
  type ListingVideo,
} from "../../services/listing.service";

interface Props {
  listingId: string;
  listingStatus?: string;
}

export default function PGVideoManager({
  listingId,
  listingStatus,
}: Props) {
  const [videos, setVideos] = useState<ListingVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canUpload = ["DRAFT", "PUBLISHED"].includes(
    String(listingStatus ?? "").toUpperCase()
  );

  async function loadVideos() {
    try {
      setLoading(true);
      setError("");

      const result = await listingVideoService.getAll(listingId);
      setVideos(result.videos ?? []);
    } catch (err: unknown) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message ?? "Unable to load PG videos."
          : "Unable to load PG videos."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadVideos();
  }, [listingId]);

  async function handleUpload() {
    if (!selectedFile) {
      setError("Please select a video first.");
      return;
    }

    if (videos.length >= 3) {
      setError("A PG can have a maximum of 3 videos.");
      return;
    }

    if (!canUpload) {
      setError("Videos cannot be uploaded while this PG is under review.");
      return;
    }

    try {
      setUploading(true);
      setProgress(0);
      setError("");
      setSuccess("");

      // 1. Ask backend for signed upload parameters.
      const signature =
        await listingVideoService.getUploadSignature(listingId);

      // 2. Upload directly to Cloudinary.
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("api_key", signature.apiKey);
      formData.append("timestamp", String(signature.timestamp));
      formData.append("public_id", signature.publicId);
      formData.append("signature", signature.signature);
      formData.append("overwrite", "false");

      const cloudinaryResponse = await axios.post(
        signature.uploadUrl,
        formData,
        {
          onUploadProgress: (event) => {
            if (event.total) {
              setProgress(
                Math.round((event.loaded * 100) / event.total)
              );
            }
          },
        }
      );

      // 3. Ask backend to verify and save the uploaded asset.
      await listingVideoService.completeUpload(listingId, {
        publicId: cloudinaryResponse.data.public_id,
        title: title.trim(),
        description: description.trim(),
      });

      setSelectedFile(null);
      setTitle("");
      setDescription("");
      setProgress(100);
      setSuccess("PG tour video uploaded successfully.");

      await loadVideos();
    } catch (err: unknown) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message ??
              "Video upload failed. Please try again."
          : err instanceof Error
            ? err.message
            : "Video upload failed."
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(video: ListingVideo) {
    if (
      !window.confirm(
        `Delete "${video.title || "this video"}"?`
      )
    ) {
      return;
    }

    try {
      setDeletingId(video.id);
      setError("");
      setSuccess("");

      await listingVideoService.delete(listingId, video.id);

      setVideos((current) =>
        current.filter((item) => item.id !== video.id)
      );

      setSuccess("Video deleted successfully.");
    } catch (err: unknown) {
      setError(
        axios.isAxiosError(err)
          ? err.response?.data?.message ?? "Unable to delete video."
          : "Unable to delete video."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="form-section">
      <div className="form-section-heading">
        <div className="form-section-icon">
          <Video size={20} />
        </div>

        <div>
          <h2>PG Tour Videos</h2>
          <p>
            Upload videos to help students and professionals
            explore your PG.
          </p>
        </div>
      </div>

      <div className="video-manager-count">
        <strong>{videos.length} / 3 videos uploaded</strong>
      </div>

      {error && (
        <div className="listing-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <p role="status" className="video-success">
          {success}
        </p>
      )}

      {loading ? (
        <p>Loading PG videos...</p>
      ) : (
        <>
          {videos.length === 0 ? (
            <div className="video-empty">
              <Video size={32} />
              <p>No PG tour videos uploaded yet.</p>
            </div>
          ) : (
            <div className="pg-video-grid">
              {videos.map((video) => (
                <article className="pg-video-card" key={video.id}>
                  <div className="pg-video-preview">
                    <video
                      controls
                      preload="metadata"
                      poster={video.thumbnailUrl ?? undefined}
                      src={video.videoUrl}
                    />
                  </div>

                  <div className="pg-video-info">
                    <h3>{video.title || "PG Tour Video"}</h3>

                    {video.description && (
                      <p>{video.description}</p>
                    )}

                    <button
                      type="button"
                      className="secondary-button"
                      disabled={deletingId === video.id}
                      onClick={() => void handleDelete(video)}
                    >
                      {deletingId === video.id ? (
                        <Loader2 size={16} />
                      ) : (
                        <Trash2 size={16} />
                      )}
                      Delete Video
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {canUpload && videos.length < 3 ? (
            <div className="video-upload-area">
              <h3>Upload a PG tour video</h3>

              <label>
                Video title
                <input
                  type="text"
                  maxLength={100}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Example: Complete PG Tour"
                  disabled={uploading}
                />
              </label>

              <label>
                Description
                <textarea
                  maxLength={500}
                  value={description}
                  onChange={(event) =>
                    setDescription(event.target.value)
                  }
                  placeholder="Describe your PG video"
                  disabled={uploading}
                />
              </label>

              <label>
                Select video
                <input
                  type="file"
                  accept="video/*"
                  disabled={uploading}
                  onChange={(event) =>
                    setSelectedFile(event.target.files?.[0] ?? null)
                  }
                />
              </label>

              {selectedFile && (
                <p>
                  Selected: {selectedFile.name}
                </p>
              )}

              {uploading && (
                <div className="video-progress">
                  <progress value={progress} max="100" />
                  <span>{progress}% uploaded</span>
                </div>
              )}

              <button
                type="button"
                className="primary-button"
                disabled={uploading || !selectedFile}
                onClick={() => void handleUpload()}
              >
                {uploading ? (
                  <>
                    <Loader2 size={16} />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload size={16} />
                    Upload Video
                  </>
                )}
              </button>
            </div>
          ) : (
            <p className="video-limit-message">
              {canUpload
                ? "You have reached the maximum of 3 videos for this PG."
                : "Video uploads are unavailable while this PG is under admin review."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
