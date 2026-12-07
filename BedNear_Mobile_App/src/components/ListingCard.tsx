
import React from 'react';
import {
  Image,
  Pressable,
  Text,
  View,
} from 'react-native';

import {
  Heart,
  MapPin,
  ArrowUpRight,
  CarFront,
  Footprints,
  Play,
  Image as ImageIcon,
} from 'lucide-react-native';

import { colors } from '../constants/theme';
import {
  Listing,
  ListingVideo,
  TravelMode,
} from '../types/listing';

import { formatCurrency } from '../utils/formatters';
import { useFavouriteStore } from '../store/favourite.store';

import AvailabilityBadge from './AvailabilityBadge';
import ListingVideoPlayer from './ListingVideoPlayer';

import { styles } from './ListingCard.styles';

import {
  formatRouteDistance,
  formatRouteDuration,
} from '../services/route.service';

type Props = {
  listing: Listing;
  onPress: () => void;
  travelMode?: TravelMode;
};

export default function ListingCard({
  listing,
  onPress,
  travelMode = 'DRIVE',
}: Props) {
  const saved = useFavouriteStore(state =>
    state.has(listing.id)
  );

  const toggle = useFavouriteStore(state => state.toggle);

  const [selectedVideo, setSelectedVideo] =
    React.useState<ListingVideo | null>(null);

  const [imageFailed, setImageFailed] = React.useState(false);

  // DEBUG: Check image URLs received by the card
React.useEffect(() => {
  console.log('------------------------------');
  console.log('PG NAME:', listing.name);
  console.log('PG IMAGE URL:', listing.image);
  console.log('PG PHOTOS:', listing.photos);
  console.log('------------------------------');
}, [listing.id, listing.image, listing.photos]);

  React.useEffect(() => {
    setImageFailed(false);
  }, [listing.image]);

  const availableVideos = listing.videos ?? [];

  const firstVideo = availableVideos.find(
    video =>
      typeof video.videoUrl === 'string' &&
      video.videoUrl.trim().length > 0
  );

  const route =
    travelMode === 'DRIVE'
      ? listing.drivingRoute
      : listing.walkingRoute;

  const imageUrl =
    typeof listing.image === 'string'
      ? listing.image.trim()
      : '';

  return (
    <>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          { opacity: pressed ? 0.94 : 1 },
        ]}
      >
        {/* PG IMAGE */}
        <View style={styles.imageWrap}>
          {!imageFailed && imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.image}
              resizeMode="cover"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <ImageIcon
                size={38}
                color={colors.muted}
              />
              <Text style={styles.imagePlaceholderText}>
                PG photo unavailable
              </Text>
            </View>
          )}

          {/* FAVOURITE */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              saved ? 'Remove from saved PGs' : 'Save PG'
            }
            hitSlop={8}
            onPress={event => {
              event.stopPropagation();
              toggle(listing.id);
            }}
            style={styles.heart}
          >
            <Heart
              size={20}
              color={saved ? colors.accent : colors.primary}
              fill={saved ? colors.accent : 'transparent'}
            />
          </Pressable>

          {/* AVAILABILITY */}
          <View style={styles.badgeWrap}>
            <AvailabilityBadge
              availableBeds={listing.availableBeds}
              confirmedAt={listing.availabilityConfirmedAt}
            />
          </View>
        </View>

        {/* PG DETAILS */}
        <View style={styles.content}>
          {/* NAME + VIDEO TOUR */}
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {listing.name}
            </Text>

            {firstVideo && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Watch ${listing.name} PG tour`}
                style={styles.videoTourButton}
                onPress={event => {
                  event.stopPropagation();
                  setSelectedVideo(firstVideo);
                }}
              >
                <Play
                  size={13}
                  color="#FFFFFF"
                  fill="#FFFFFF"
                />

                <Text style={styles.videoTourText}>
                  PG TOUR
                </Text>
              </Pressable>
            )}
          </View>

          {/* LOCATION */}
          <View style={styles.locationRow}>
            <MapPin size={14} color={colors.muted} />

            <Text style={styles.location} numberOfLines={1}>
              {listing.locality}, Bengaluru
            </Text>
          </View>

          {/* ROUTE */}
          {route ? (
            <View style={styles.routeRow}>
              {travelMode === 'DRIVE' ? (
                <CarFront
                  size={16}
                  color={colors.primary}
                />
              ) : (
                <Footprints
                  size={16}
                  color={colors.primary}
                />
              )}

              <Text style={styles.routeText}>
                {formatRouteDistance(route.distanceMeters)}
                {' · '}
                {formatRouteDuration(route.durationSeconds)}
                {travelMode === 'DRIVE' ? ' by car' : ' walk'}
              </Text>
            </View>
          ) : (
            <Text style={styles.routeUnavailable}>
              {listing.latitude != null &&
              listing.longitude != null
                ? 'Travel distance unavailable'
                : 'Location coordinates unavailable'}
            </Text>
          )}

          {/* TAGS */}
          <View style={styles.tags}>
            <Text style={styles.tag}>
              {listing.sharing}
            </Text>

            <Text style={styles.tag}>
              {listing.gender === 'Any'
                ? 'All genders'
                : listing.gender}
            </Text>
          </View>

          {/* PRICE */}
          <View style={styles.footer}>
            <View>
              <Text style={styles.rent}>
                {formatCurrency(listing.rent)}
                <Text style={styles.month}> / month</Text>
              </Text>

              <Text style={styles.deposit}>
                Deposit {formatCurrency(listing.deposit)}
              </Text>
            </View>

            <View style={styles.arrow}>
              <ArrowUpRight
                size={20}
                color={colors.accent}
              />
            </View>
          </View>
        </View>
      </Pressable>

      {/* VIDEO PLAYER */}
      {selectedVideo && (
        <ListingVideoPlayer
          visible={true}
          videoUrl={selectedVideo.videoUrl}
          title={selectedVideo.title}
          onClose={() => setSelectedVideo(null)}
        />
      )}
    </>
  );
}
