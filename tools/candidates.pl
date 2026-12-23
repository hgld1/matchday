# Lists players whose club spell overlaps one of that club's Premier League seasons, most famous first.
use strict; use warnings; use JSON::PP;
sub rd { open my $f,'<:raw',$_[0] or die "$_[0]: $!"; local $/; decode_json(<$f>)->{results}{bindings} }
my (%pl,%best);
for (@{rd('tools/raw/seasons.json')}) { my ($c)=$_->{club}{value}=~/(Q\d+)$/; $pl{$c}{$_->{year}{value}}=1 }
my $now=1900+(localtime)[5]; $pl{$_}{$now-1}=1 for keys %pl; # recent seasons may be missing here, so be generous: build.pl is strict
my %title=map { my ($p)=$_->{p}{value}=~/(Q\d+)$/; $p=>$_->{title}{value} } @{rd('tools/raw/titles.json')};
for my $c (keys %pl) { for my $r (@{rd("tools/raw/$c.json")}) {
  my ($p)=$r->{p}{value}=~/(Q\d+)$/; next unless $title{$p};
  my ($s)=$r->{start}{value}=~/^(\d{4})/; my $e=($r->{end}{value}//$now)=~/^(\d{4})/?$1:$now;
  next unless grep { $_>=$s-1 && $_<=$e } keys %{$pl{$c}};
  $best{$p}=$r->{links}{value};
}}
if (-s "tools/raw/undated.json") { for (@{rd("tools/raw/undated.json")}) { my ($p)=$_->{p}{value}=~/(Q\d+)$/; $title{$p}=$_->{title}{value}; $best{$p}=$_->{links}{value} } }
binmode STDOUT,":utf8";
print "$title{$_}\n" for sort { $best{$b}<=>$best{$a} || $a cmp $b } keys %best;
